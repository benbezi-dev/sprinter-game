// Le fantôme suit le temps simulé depuis le premier appui. Il ne fait partie
// ni des coureurs physiques, ni des concurrents contrôlés par le jeu.
import { postureDe } from './longueur-rendu.js';

/** `nom` : a qui est la trace qu'on relit, ecrit au-dessus du fantome en 3D.
 *  @param {number[][] | null} lecture @param {string} nom */
export function traceSaut(lecture = null, nom = '') {
  return { lecture, nom, images: [], t: 0, index: 0, prochain: 0 };
}

export function suivreSaut(f, e, j, dt, taille) {
  if (e.phase === 'attente' || e.phase === 'repos' || e.phase === 'temps') return;
  f.t += dt;
  if (f.lecture || f.t < f.prochain || e.finAnnoncee) return;
  // 20 images/s, positions relatives au départ en millimètres. Au-delà de
  // 30 secondes, réduire la fréquence au lieu de perdre la réception.
  if (f.images.length >= 600) f.images = f.images.filter((_, i) => !(i % 2));
  f.prochain = f.t + (f.t > 29 ? 0.1 : 0.05) - 0.0001;
  // (sur l'avant-dernier appui, la posture n'abaisse que le bassin : la foulee, libre, se relit par sa cadence)
  const vue = postureDe(e, j, taille / j.look.h), p = vue && vue.jambes ? vue : null;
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

/**
 * LE PLAN D'UN SAUT REJOUE SEUL (longueur-course.js, phase 'fantome') : les
 * instants qui comptent, lus une fois dans la trace, en secondes.
 *
 * `contact` : les talons dans le sable. Le corps passe d'un coup de la vitesse
 * du vol a zero ; un athlete qui casse son bond ou traverse la planche, lui,
 * freine peu a peu — il n'a pas de contact.
 */
export function planDuSaut(images, elan) {
  const s = (i) => images[i][0] / 1000;
  let envol = null, contact = null;
  for (let i = 1; i < images.length && contact == null; i++) {
    if (envol == null && images[i][1] >= elan * 1000) envol = s(i);
    if (images[i][2] === 0 && images[i - 1][2] > 3000) contact = i;
  }
  const fin = s(images.length - 1);
  return { envol, fin, contact: contact == null ? null : s(contact),
    chute: contact == null ? null : images[contact][1] / 1000 };
}

/** L'image du saut a l'instant voulu ; la derniere tient, sans s'effacer. */
export function imageDuRejeu(f) {
  const fin = f.lecture[f.lecture.length - 1][0] / 1000;
  return imageFantome({ ...f, index: 0, t: Math.min(f.t, fin - 0.001) });
}

/**
 * Le fantome qui saute seul, a sa place dans la profondeur. Peint plein sur une
 * toile a part, puis pose en transparence : transparent facette par facette, il
 * montrait son maillage.
 */
let toile = null;
export function dessinerFantomeSeul(ctx, api, j, y0, A, Core) {
  const k = api.scaleM() * j.look.h / Core.C.MODEL_H;
  const [x, y] = api.ground(j.d, y0);
  const cote = api.scaleM() * 5, ech = Math.abs(ctx.getTransform().a) || 1;
  const px = Math.ceil(cote * ech);
  if (!toile) toile = document.createElement('canvas');
  if (toile.width !== px) toile.width = toile.height = px;
  const c = toile.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, px, px);
  const gx = x - cote / 2, gy = y - cote * 0.75;
  c.setTransform(ech, 0, 0, ech, -gx * ech, -gy * ech);
  A.drawFacetFigure(c, A.personCapsules(j, api.rot, j.roulis || 0, false, false, A.niveauDetail(k)), x, y, k);
  ctx.save();
  ctx.globalAlpha *= 0.6;
  ctx.drawImage(toile, gx, gy, cote, cote);
  ctx.restore();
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
