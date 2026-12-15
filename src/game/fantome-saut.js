// Le fantôme suit le temps simulé depuis le premier appui. Il ne fait partie
// ni des coureurs physiques, ni des concurrents contrôlés par le jeu.
import { postureDe } from './longueur-rendu.js';

/** @param {number[][] | null} lecture */
export function traceSaut(lecture = null) {
  return { lecture, images: [], t: 0, index: 0, prochain: 0 };
}

export function suivreSaut(f, e, j, dt, taille) {
  if (e.phase === 'attente' || e.phase === 'repos' || e.phase === 'temps') return;
  f.t += dt;
  if (f.lecture || f.t < f.prochain || e.finAnnoncee) return;
  // 20 images/s, positions relatives au départ en millimètres. Au-delà de
  // 30 secondes, réduire la fréquence au lieu de perdre la réception.
  if (f.images.length >= 600) f.images = f.images.filter((_, i) => !(i % 2));
  f.prochain = f.t + (f.t > 29 ? 0.1 : 0.05) - 0.0001;
  const p = postureDe(e, j, taille / j.look.h);
  const a = p ? [...p.jambes[0], ...p.jambes[1], ...p.bras[0], ...p.bras[1]] : Array(10).fill(0);
  f.images.push([f.t, j.d - e.depart, j.v, j.stride, j.drivePitch, j.tete,
    p?.w, p?.buste, p?.leve, p?.hanche, j.roulis, ...a].map(v => Math.round((v || 0) * 1000)));
}

export function imageFantome(f) {
  const ms = f.t * 1000, images = f.lecture;
  if (!images || ms > images[images.length - 1][0] + 450) return null;
  while (f.index + 1 < images.length && images[f.index + 1][0] <= ms) f.index++;
  const a = images[f.index], b = images[f.index + 1] || a;
  const u = a === b ? 0 : Math.max(0, (ms - a[0]) / (b[0] - a[0]));
  const v = a.map((n, i) => (n + (b[i] - n) * u) / 1000);
  // Ne pas interpoler les angles avec des zéros quand la foulée est libre.
  const pose = !a[6] || !b[6] ? (a[6] ? a : b).map(x => x / 1000) : v;
  return { d: v[1], v: v[2], stride: v[3], drivePitch: v[4], tete: v[5], roulis: v[10],
    posture: v[6] ? { w: v[6], buste: pose[7], leve: pose[8], hanche: pose[9],
      jambes: [pose.slice(11, 14), pose.slice(14, 17)], bras: [pose.slice(17, 19), pose.slice(19, 21)] } : null,
    alpha: a === b ? Math.max(0, 1 - (ms - a[0]) / 450) : 1 };
}

export function dessinerFantome(ctx, api, e, A, Core) {
  const image = imageFantome(e.fantome);
  if (!image) return;
  const j = { ...image, look: Object.values(Core.ZEZE)[2], maxSpeed: A.G.player.maxSpeed, fallAnim: 0, celebrate: 0 };
  // En attendant le premier appui, le fantôme se balance et applaudit
  // au rythme du stade, sans figer la toute première image de l'élan.
  if (e.phase === 'attente') {
    j.d = 0;
    j.posture = postureDe(e, j, Core.C.MODEL_H / j.look.h);
  }
  const k = api.scaleM() * j.look.h / Core.C.MODEL_H;
  const [x, y] = api.ground(e.depart + image.d, e.pisteY + 0.68);
  const corps = A.personCapsules(j, api.rot, 0, false, false, A.niveauDetail(k));
  ctx.save();
  ctx.globalAlpha *= 0.56 * image.alpha;
  A.drawFacetFigure(ctx, corps, x, y, k);
  ctx.restore();
}
