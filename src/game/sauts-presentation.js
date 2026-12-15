/* ---------------------------------------------------------------------------
   JUMPER — la presentation du stade avant un concours
   ---------------------------------------------------------------------------
   L'auteur (15/12/2026) : « Comme pour Sprinter, quand tu es dans le mode
   carriere, il y a le stade qui apparait et il y a le tour de stade. La pareil,
   fais pareil pour Jumper, parce que c'est trop lineaire, c'est trop direct.
   [...] Fais un tour de piste, montre les athletes qui se preparent. »

   Pendant que la carte de l'etape se lit (sauts-commun.tsx, CarteEtape), la
   camera ne reste plus posee sur la marque du joueur :

     1. le stade apparait, en plan large, depuis le bout de la ligne droite ;
     2. elle remonte la ligne droite jusqu'au sautoir — le sable, la planche,
        les panneaux, les officiels ;
     3. elle longe la piste d'elan, ou les adversaires s'echauffent : l'un
        etalonne sa course d'elan, deux trottinent, un autre fait ses gammes,
        deux s'etirent au bout du sable ;
     4. elle se pose sur la marque du joueur, au cadre du concours.

   La projection du moteur est une isometrie fixe : la camera glisse et zoome,
   elle ne tourne pas autour du stade. C'est un travelling le long de la ligne
   droite, pas un tour a 360 degres.

   Ce module ne connait que le repere du sautoir (x le long de la piste
   d'elan, y en travers) ; longueur-course.js le branche sur la camera et sur
   les pieces du rendu. Les adversaires n'existent ici que pour l'image : le
   concours, lui, ne change pas d'une ligne.
--------------------------------------------------------------------------- */

const lisse = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

/** Ce que font les adversaires pendant que la camera passe. */
const ROLES = ['elan', 'footing', 'etirement', 'gammes', 'footing', 'etirement'];

/** La disparition des adversaires, une fois la presentation finie (s). */
const FONDU = 0.45;

/**
 * Une presentation neuve. `noms` sont ceux des adversaires (les looks du
 * moteur s'en deduisent, comme pour le favori de la carte), `duree` celle de
 * la carte, `pool` la palette de l'etape.
 */
export function creerPresentation({ noms = [], duree = 10, depart, ligne, fosseX, pisteY, pool }) {
  const K = globalThis.SprinterCore;
  const Y = pisteY;
  const athletes = [];
  noms.slice(0, ROLES.length).forEach((nom, i) => {
    const role = ROLES[i];
    const look = (K && K.ZEZE && K.ZEZE[nom]) || (K && K.lookFor ? K.lookFor(nom, pool) : null);
    if (!look) return;
    const r = { name: nom, look, stride: i * 0.7, v: 0, maxSpeed: 12, fallAnim: 0, celebrate: 0, buste: 0 };
    // ou chacun se tient : loin de la marque du joueur, pour que la camera
    // posee sur lui a la fin ne les coupe pas en deux
    const a = { r, role, t: i * 1.3, x: 0, y: Y, cap: 0, sens: 1 };
    if (role === 'elan') { a.x0 = depart + 12; a.x1 = ligne - 4; a.x = a.x0; a.y = Y; }
    else if (role === 'footing') {
      const cote = athletes.filter(b => b.role === 'footing').length ? -1 : 1;
      a.x0 = depart + 16; a.x1 = ligne - 8; a.x = mix(a.x0, a.x1, 0.3 + 0.4 * (i % 2)); a.y = Y + cote * 2.3;
      a.sens = cote > 0 ? 1 : -1;
    } else if (role === 'gammes') { a.x0 = depart + 20; a.x1 = depart + 30; a.x = a.x0; a.y = Y - 2.2; }
    else {
      const n = athletes.filter(b => b.role === 'etirement').length;
      a.x = fosseX + 11.5 + n * 1.6; a.y = Y - 2.4 - n * 0.9;
      a.cap = Math.PI * (n ? 0.9 : 1.1);
    }
    athletes.push(a);
  });
  return { t: 0, duree: Math.max(4, duree), fin: null, depart, ligne, fosseX, Y, athletes };
}

/** Le temps passe : les adversaires bougent, la camera avance sur son chemin. */
export function avancerPresentation(tour, dt) {
  tour.t += dt;
  if (tour.fin != null) tour.fin += dt;
  for (const a of tour.athletes) {
    a.t += dt;
    const r = a.r;
    if (a.role === 'elan') {
      // L'ETALONNAGE DE LA COURSE D'ELAN : il part de sa marque, monte en
      // vitesse, coupe avant la planche, puis revient en marchant.
      const aller = a.x1 - a.x0;
      if (a.sens > 0) {
        const u = (a.x - a.x0) / aller;
        r.v = u < 0.8 ? mix(3, 8.6, lisse(u / 0.8)) : mix(8.6, 2.5, lisse((u - 0.8) / 0.2));
        a.x += r.v * dt; a.cap = 0;
        if (a.x >= a.x1) { a.x = a.x1; a.sens = -1; }
      } else {
        r.v = 1.4; a.x -= r.v * dt; a.cap = Math.PI;
        if (a.x <= a.x0) { a.x = a.x0; a.sens = 1; }
      }
      r.stride += dt * (1.6 + r.v * 0.85);
    } else if (a.role === 'footing') {
      r.v = 3.1;
      a.x += a.sens * r.v * dt; a.cap = a.sens > 0 ? 0 : Math.PI;
      if (a.x >= a.x1) { a.x = a.x1; a.sens = -1; }
      if (a.x <= a.x0) { a.x = a.x0; a.sens = 1; }
      r.stride += dt * (1.6 + r.v * 0.85);
    } else if (a.role === 'gammes') {
      // LES GAMMES : montees de genoux, la cadence et l'amplitude d'un sprint,
      // en avancant au pas.
      r.v = 6.5;
      a.x += a.sens * 1.1 * dt; a.cap = a.sens > 0 ? 0 : Math.PI;
      if (a.x >= a.x1) { a.x = a.x1; a.sens = -1; }
      if (a.x <= a.x0) { a.x = a.x0; a.sens = 1; }
      r.stride += dt * 9.5;
    } else {
      // L'ETIREMENT : debout, le buste qui descend vers les pieds et remonte.
      r.v = 0;
      r.buste = -0.55 * (0.5 - 0.5 * Math.cos(a.t * 1.6));
    }
  }
}

/** La presentation est-elle finie, fondu compris ? */
export const presentationFinie = (tour) => tour.fin != null && tour.fin >= FONDU;

/**
 * Le chemin de la camera, en coordonnees du sautoir. `repos` est le cadre du
 * concours sur la marque du joueur ([x, y] vise, et zoom) : la presentation y
 * arrive, sans saut d'image quand la carte se ferme.
 */
export function cameraPresentation(tour, repos, zoomRepos) {
  const { depart, ligne, fosseX, Y } = tour;
  const cles = [
    [0.00, depart + 84, Y - 2.0, 0.6],    // le stade apparait, plan large, au bout de la ligne droite
    [0.24, fosseX + 16, Y - 0.5, 0.95],   // on remonte la ligne droite, la tribune dans le cadre
    [0.46, fosseX + 3, Y + 0.8, 1.6],     // le sable, la planche, les officiels
    [0.74, depart + 22, Y + 0.8, 1.85],   // la piste d'elan, ou l'on s'echauffe
    [1.00, repos[0], repos[1], zoomRepos], // la marque du joueur
  ];
  const u = Math.max(0, Math.min(1, tour.t / tour.duree));
  let i = 0;
  while (i < cles.length - 2 && u > cles[i + 1][0]) i++;
  const a = cles[i], b = cles[i + 1];
  const k = lisse((u - a[0]) / (b[0] - a[0]));
  // le zoom se melange en echelle logarithmique : le plan large ne s'ouvre
  // pas plus vite qu'il ne se resserre
  const zoom = Math.exp(mix(Math.log(a[3]), Math.log(b[3]), k));
  return { vise: [mix(a[1], b[1], k), mix(a[2], b[2], k)], zoom };
}

/** Les adversaires, ranges parmi les pieces debout du sautoir. */
export function piecesPresentation(tour, api, out) {
  const alpha = tour.fin == null ? 1 : Math.max(0, 1 - tour.fin / FONDU);
  if (alpha <= 0) return;
  for (const a of tour.athletes) {
    out.push({ profondeur: api.depthOf(a.x, a.y), sorte: 'echauffement', a, alpha });
  }
}

/** Un adversaire, dessine comme les coureurs du moteur, avec son ombre. */
export function dessinerEchauffement(ctx, api, pc, A) {
  const G = api.G, C = api.C, a = pc.a;
  const g = api.ground(a.x, a.y);
  if (g[0] < -200 || g[0] > G.VW + 200 || g[1] < -260 || g[1] > G.VH + 200) return;
  const m = api.scaleM();
  const k = m * (a.r.look.h / C.MODEL_H);
  ctx.save();
  ctx.globalAlpha *= pc.alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(g[0], g[1], 16 * m / 30, 6 * m / 30, 0, 0, Math.PI * 2); ctx.fill();
  const caps = A.personCapsules(a.r, (api.rot || 0) + a.cap, 0, false, false, A.niveauDetail(k));
  A.drawFacetFigure(ctx, caps, g[0], g[1], k, false, a.r.look.facettes);
  ctx.restore();
}
