/* ---------------------------------------------------------------------------
   JUMPER — les sensations du saut : camera, secousses, sable qui vole
   ---------------------------------------------------------------------------
   Ce fichier ne decide RIEN du saut. Le reglement est dans longueur.js, la
   marque dans longueur-jeu.js, la mise en piste dans longueur-course.js. Ici
   vit ce qu'on regle a l'oeil, manette en main : de combien la camera se
   resserre sur l'appel, combien de temps le monde se fige a l'impact, combien
   de grains de sable partent devant les talons.

   TOUT EST DANS UN SEUL OBJET (SENSATIONS) pour qu'on puisse le retoucher sans
   relire la mecanique. Le systeme de grains, lui, est pur : il vit dans
   l'etat du saut, avance avec le pas du monde, et se dessine par l'api du
   sautoir — il ne connait ni le moteur ni la fenetre.
--------------------------------------------------------------------------- */

export const SENSATIONS = {
  /**
   * L'ELAN. Le sauteur court avec le moteur du 100 m ; on lui donne un peu
   * plus de poussee par appui et un peu moins de freinage, pour que la vitesse
   * monte franchement sur les quarante metres. Le PLAFOND (VITESSE_ELAN_MAX)
   * ne bouge pas : le meilleur saut possible reste celui qu'il etait.
   */
  elan: { poussee: 1.22, freinage: 0.86 },

  /**
   * LA CAMERA, par phase du saut. `zoom` multiplie l'echelle du monde (plus
   * grand = plus pres), `devant` est l'avance du cadre sur l'athlete en metres
   * de piste, `amorti` la raideur du rattrapage du zoom (par seconde).
   *
   *   repos / attente   pres de l'athlete sur sa marque
   *   elan              recule a mesure que la vitesse monte (la vitesse se
   *                     voit au decor qui defile), puis se resserre a
   *                     l'approche de la planche
   *   appel             gros plan sec sur le pied d'appel, au ralenti
   *   vol               s'ouvre pour montrer l'arc et le sable vise ; le cadre
   *                     glisse vers le point de chute
   *   reception         coup de zoom a l'impact, puis plan serre sur le sable
   */
  camera: {
    repos: { zoom: 2.55, devant: 2.0, amorti: 2.0 },
    elan: { zoomArret: 2.55, zoomPleine: 2.15, approche: 2.75, devant: 2.4, devantPleine: 4.2, amorti: 2.4 },
    appel: { zoom: 3.25, devant: 1.6, amorti: 9.0 },
    vol: { zoom: 2.35, amorti: 3.2, versChute: 0.55 },
    reception: { zoom: 3.0, devant: 0.8, amorti: 4.0 },
    record: { zoom: 4.2, amorti: 2.0 },
    /** Le coup de zoom de l'impact : ajoute au zoom, il retombe exponentiellement. */
    coupImpact: 0.45, coupAppel: 0.25, retombeeCoup: 7.0,
  },

  /** LA SECOUSSE (G.shake du moteur : 1 = neuf pixels d'amplitude). */
  secousse: { appel: 0.22, impactMin: 0.45, impactMax: 0.95, fesses: 0.18 },

  /**
   * L'ARRET SUR IMAGE (hit-stop), en millisecondes REELLES : le monde se fige
   * presque, le temps que l'oeil enregistre le choc.
   */
  arret: { appel: 55, impact: 85, tempo: 0.04 },

  /**
   * LE RAMENE VISUEL. Le ramene NOTE reste le geste du joueur (les deux
   * pouces). Mais aucun sauteur n'arrive jambes pendantes : sans le geste, les
   * jambes viennent quand meme devant, tard et a moitie — ce que la note
   * `sans` / `tard` compte deja (les pieds a peine devant le bassin).
   */
  ramene: { auto: 0.17, ampleurAuto: 0.72, montee: 0.18 },

  /** LE FONDU du vol vers la reception, en secondes : plus de saut de posture. */
  fonduReception: 0.09,

  /**
   * LE CONTACT AU SOL, en unites du rig. Le plancher du bassin assis depend de
   * l'inclinaison du buste (mesure sur le rig, tools/apercu-saut.html) :
   *   buste  +0,1 -> 0,198    -0,4 -> 0,189    -0,8 -> 0,167    -0,95 -> 0,155
   * `enfonce` est ce que le sable meuble accepte sous les fesses ; `genou` la
   * hauteur mini du genou au-dessus du sable.
   */
  contact: { bassin0: 0.197, bassinLin: 0.010, bassinQuad: 0.035, enfonce: 0.025, genou: 0.10 },

  /** LES GRAINS DE SABLE. */
  grains: {
    max: 420,
    gravite: 9.81,
    impact: { n: 150, vitesse: 4.6, ouverture: 0.95, montee: 3.4, dispersion: 0.55 },
    chasse: { n: 70, vitesse: 2.6, ouverture: 0.7, montee: 2.0, dispersion: 0.35 },
    fesses: { n: 45, vitesse: 1.4, ouverture: 3.1, montee: 1.4, dispersion: 0.30 },
    appel: { n: 16, vitesse: 1.3, ouverture: 2.2, montee: 0.9, dispersion: 0.15 },
    taille: [0.014, 0.034],
    vie: [0.55, 1.05],
  },

  /** L'ONDE dans le sable a l'impact : un bourrelet qui s'ouvre et s'efface. */
  onde: { duree: 0.45, rayon: 0.85 },

  /** LA TRAINEE du vol : l'arc du centre de masse, en pointilles qui s'effacent. */
  trainee: { points: 26, pas: 0.022, vie: 0.6 },
};

/* ------------------------------------------------------- les grains */

/** Un alea leger et local : les grains n'ont pas a etre reproductibles. */
const hasard = Math.random;

/**
 * Lancer une poignee de grains.
 *
 *   e      l'etat du saut (les grains y vivent : e.grains)
 *   sorte  'impact' | 'chasse' | 'fesses' | 'appel'
 *   x, y   le point d'emission, en metres du sautoir
 *   force  multiplie le nombre et la vitesse (1 = la reference)
 *   sable  true pour la couleur du sable, false pour la poussiere de piste
 */
export function lancerGrains(e, sorte, x, y, force = 1, sable = true) {
  const S = SENSATIONS.grains, p = S[sorte];
  if (!p) return;
  const liste = e.grains || (e.grains = []);
  const n = Math.round(p.n * Math.max(0.3, force));
  for (let i = 0; i < n; i++) {
    if (liste.length >= S.max) liste.shift();
    // l'ouverture est centree sur l'avant (+x) : un eventail, pas une sphere
    const a = (hasard() - 0.5) * p.ouverture * 2;
    const v = p.vitesse * force * (0.35 + 0.65 * hasard());
    liste.push({
      x: x + (hasard() - 0.5) * 0.12, y: y + (hasard() - 0.5) * 0.25, z: 0.02,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8 + (hasard() - 0.5) * p.dispersion * 2,
      vz: p.montee * force * (0.4 + 0.6 * hasard()),
      t: 0, vie: S.vie[0] + hasard() * (S.vie[1] - S.vie[0]),
      r: S.taille[0] + hasard() * (S.taille[1] - S.taille[0]),
      teinte: hasard(), sable,
    });
  }
}

/** Faire avancer les grains d'un pas. Ceux qui retombent se posent et s'effacent. */
export function avancerGrains(e, dt) {
  const liste = e.grains;
  if (!liste || !liste.length) return;
  const g = SENSATIONS.grains.gravite;
  let k = 0;
  for (const q of liste) {
    q.t += dt;
    if (q.t >= q.vie) continue;
    if (q.z > 0) {
      q.vz -= g * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      // un rien de trainee d'air : les petits grains freinent plus
      const f = Math.exp(-dt * (0.6 / (q.r * 20)));
      q.vx *= f; q.vy *= f;
      if (q.z <= 0) { q.z = 0; q.vx = q.vy = q.vz = 0; }
    }
    liste[k++] = q;
  }
  liste.length = k;
}

/** L'onde dans le sable, a l'impact. */
export function lancerOnde(e, x, y, force = 1) {
  e.onde = { x, y, t: 0, force };
}

export function avancerOnde(e, dt) {
  if (!e.onde) return;
  e.onde.t += dt;
  if (e.onde.t > SENSATIONS.onde.duree) e.onde = null;
}

/** La trainee du vol : on y pousse le centre de masse a chaque pas. */
export function pousserTrainee(e, x, y, z) {
  const T = SENSATIONS.trainee;
  const l = e.trainee || (e.trainee = []);
  const dernier = l[l.length - 1];
  if (dernier && Math.hypot(x - dernier.x, z - dernier.z) < T.pas) return;
  l.push({ x, y, z, age: 0 });
  if (l.length > T.points) l.shift();
}

export function avancerTrainee(e, dt) {
  const l = e.trainee;
  if (!l) return;
  const vie = SENSATIONS.trainee.vie;
  for (const p of l) p.age += dt;
  while (l.length && l[0].age > vie) l.shift();
}

/* ------------------------------------------------------- le dessin */

const COULEURS = {
  terre: [[226, 194, 140], [204, 168, 112], [240, 214, 168]],
  cosmos: [[196, 180, 226], [170, 150, 210], [222, 210, 244]],
  piste: [[196, 120, 108], [170, 96, 86], [220, 150, 136]],
};

/**
 * Les grains en vol, et ceux deja retombes qui s'effacent. `espace` choisit
 * la poussiere d'etoiles. Dessines dans l'ordre des pieces debout : la
 * profondeur est celle du point d'impact (voir piecesDebout).
 */
export function dessinerGrains(ctx, api, e, espace) {
  const liste = e.grains;
  if (!liste || !liste.length) return;
  const m = api.scaleM();
  ctx.save();
  for (const q of liste) {
    const pal = q.sable ? (espace ? COULEURS.cosmos : COULEURS.terre) : COULEURS.piste;
    const c = pal[Math.floor(q.teinte * pal.length) % pal.length];
    const vieRest = 1 - q.t / q.vie;
    const a = Math.min(1, vieRest * 2.2) * (q.z > 0 ? 0.95 : 0.6);
    if (a <= 0.02) continue;
    const p = api.solid(q.x, q.y, q.z);
    const s = Math.max(1.2, q.r * m);
    ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
    // les grains rapides s'etirent dans le sens de leur course
    const vit = Math.hypot(q.vx, q.vz);
    if (q.z > 0 && vit > 2) {
      const p2 = api.solid(q.x - q.vx * 0.018, q.y - q.vy * 0.018, Math.max(0, q.z - q.vz * 0.018));
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = s;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p2[0], p2[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    } else {
      ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s);
    }
  }
  ctx.restore();
}

/** L'onde : un anneau clair qui s'ouvre, un creux sombre au centre. A plat. */
export function dessinerOnde(ctx, api, e, espace) {
  const o = e.onde;
  if (!o) return;
  const O = SENSATIONS.onde;
  const u = o.t / O.duree;
  const r = O.rayon * (0.25 + 0.75 * (1 - Math.pow(1 - u, 3))) * Math.min(1.3, o.force);
  const a = (1 - u) * 0.55;
  const pts = (rr) => {
    const out = [];
    for (let i = 0; i <= 28; i++) {
      const t = (i / 28) * Math.PI * 2;
      out.push(api.solid(o.x + Math.cos(t) * rr, o.y + Math.sin(t) * rr * 0.75, 0.004));
    }
    return out;
  };
  ctx.save();
  // le creux
  const creux = pts(r * 0.45);
  ctx.beginPath();
  creux.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fillStyle = espace ? `rgba(90,70,120,${(a * 0.6).toFixed(3)})` : `rgba(120,92,52,${(a * 0.6).toFixed(3)})`;
  ctx.fill();
  // le bourrelet
  const anneau = pts(r);
  ctx.beginPath();
  anneau.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.strokeStyle = espace ? `rgba(236,226,255,${a.toFixed(3)})` : `rgba(250,232,196,${a.toFixed(3)})`;
  ctx.lineWidth = Math.max(1.5, 0.07 * api.scaleM() * (1 - u));
  ctx.stroke();
  ctx.restore();
}

/** La trainee : l'arc du centre de masse, des points qui palissent derriere lui. */
export function dessinerTrainee(ctx, api, e) {
  const l = e.trainee;
  if (!l || l.length < 2) return;
  const T = SENSATIONS.trainee;
  const m = api.scaleM();
  ctx.save();
  for (let i = 0; i < l.length; i++) {
    const p = l[i];
    const a = (1 - p.age / T.vie) * (i / l.length) * 0.55;
    if (a <= 0.02) continue;
    const q = api.solid(p.x, p.y, p.z);
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(q[0], q[1], Math.max(1, 0.045 * m * (0.4 + 0.6 * i / l.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Le plancher du bassin assis, en unites du rig, pour un buste donne. */
export function plancherBassin(buste) {
  const C = SENSATIONS.contact;
  const b = Math.min(0, buste);
  return C.bassin0 - C.bassinLin * Math.abs(b) - C.bassinQuad * b * b - C.enfonce;
}
