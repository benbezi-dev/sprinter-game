// LES POSTURES DES EXERCICES — ce que le corps du moteur ne sait pas faire en
// courant : le squat, la planche, les educatifs, le bond.
//
// Une posture imposee (pose(), sprinter-core.js, `r.posture`) donne les angles
// ABSOLUS de chaque membre — 0 vers le bas, positif vers l'avant —, le buste
// (negatif : penche en avant), la hauteur du bassin (`leve`, en unites du rig)
// et son recul sur les pieds (`hanche`). `w` est le poids de la posture : la
// foulee y entre et en sort sans a-coup. `jambes[0]` et `bras[0]` sont du cote
// de la phase de foulee 0 (le cote vu par la camera).

type Jambe = [number, number, number];
type Bras = [number, number];
export type Posture = { w: number; jambes?: [Jambe, Jambe]; bras?: [Bras, Bras]; buste?: number; leve?: number; hanche?: number;
  /** Le roulis [bras, avant-bras] du moteur : negatif, le membre s'ecarte du corps. */
  tete?: number; appui?: "paumes" | "coudes"; profondeur?: number; roule?: [number, number] };

const debout: Jambe = [0.02, 0, 0];

export const POSTURES = {
  /** Debout, au repos (29/10, « une jambe en l'air ne me plait pas ») : l'arret sans foulee figee. */
  debout(): Posture {
    return { w: 1, jambes: [debout, [-0.02, 0, 0]], bras: [[0.06, 0.18], [-0.03, 0.12]], buste: 0 };
  },
  // Après le freinage, le bras redescend complètement. La petite inspiration
  // reste visible même quand le joueur laisse le bilan ouvert.
  recuperation(t: number, succes: boolean): Posture {
    const rampe = (x:number) => .5 - .5*Math.cos(Math.PI*Math.max(0,Math.min(x,1)));
    const oui = succes ? rampe((t-.3)/.32)*(1-rampe((t-1.08)/.54)) : 0;
    const souffle = Math.sin(t*3.3) * .014;
    return {
      w:rampe(t/.52), jambes:[[.045,.02,0],[-.045,-.02,0]],
      bras:[[.06+souffle,.23+souffle], [.04+.27*oui,.22+1.66*oui]],
      buste: -.025+souffle, tete:.02-.07*oui,
    };
  },
  /** Assis sur une chaise, un banc, un canape (29/10) : les cuisses a l'horizontale, le bassin descendu et recule
   *  d'une cuisse sur les pieds, les mains posees sur les cuisses. */
  assis(): Posture {
    const j: Jambe = [1.5, 0.05, 0];
    return { w: 1, jambes: [j, j], bras: [[0.35, 1.25], [0.3, 1.2]], buste: 0.06, leve: -0.46, hanche: -0.44 };
  },
  /** Le squat, de 0 (debout) a 1 (cuisses paralleles) : la barre derriere la nuque. */
  squat(p: number): Posture {
    const d = Math.max(0, Math.min(1.1, p));
    const jambe: Jambe = [1.56 * d, -0.52 * d, 0];
    // les mains tiennent la barre posee sur les trapezes (15/11, « tu peux faire mieux ») : le bras s'ecarte du corps
    // presque a l'horizontale (roule), le coude plie, les mains a la barre de part et d'autre de la nuque
    const bras: Bras = [-0.4, -2.4];
    return { w: 1, jambes: [jambe, jambe], bras: [bras, bras], roule: [-1.3, -0.2], tete: 0.32 * d, buste: -0.55 * d, leve: -0.42 * d, hanche: -0.22 * d };
  },
  /** La pompe, de 0 (bras tendus) a 1 (poitrine au ras du sol) : le corps gaine, les coudes plient vers l'arriere. */
  pompes(p: number): Posture {
    const d = Math.max(0, Math.min(1.1, p));
    const j: Jambe = [-1.29 - .25 * d, -1.29 - .25 * d, -1.04];
    const bras: Bras = [-1.22 * d, 0.62 * d];
    return { w: 1, jambes: [j, j], bras: [bras, bras], appui: "paumes", profondeur:d, tete:.11, buste: -1.29 - .25*d, leve: -0.3 - 0.25 * d, hanche: -0.3 };
  },
  /** La planche sur les avant-bras : le corps a l'horizontale, `tremble` en radians. */
  gainage(tremble = 0): Posture {
    // le bassin a la hauteur des epaules (~0,35 m) : les jambes descendent juste ce qu'il faut vers les pointes de pied
    const j: Jambe = [-1.46 - tremble*.35, -1.46 - tremble*.35, -1.04];
    return { w: 1, jambes: [j, j], bras: [[0.0, 1.57], [0.0, 1.57]], appui: "coudes", tete:.12, buste: -1.46 + tremble, leve: -0.5, hanche: -0.3 };
  },
  /** Montee de genoux : `cote` 1 (genou du cote vu) ou -1 ; `h` de 0 a 1. */
  genoux(cote: number, h = 1): Posture {
    const haut: Jambe = [1.5 * h, 0.1, 0.3];
    const j: [Jambe, Jambe] = cote > 0 ? [haut, debout] : [debout, haut];
    const ba: Bras = [-0.9 * h, 0.4], bb: Bras = [0.7 * h, 1.8];
    return { w: 1, jambes: j, bras: cote > 0 ? [ba, bb] : [bb, ba], buste: 0.05, leve: 0.06 * h };
  },
  /** Talons-fesses : le talon monte sous la fesse. */
  talons(cote: number, h = 1): Posture {
    const haut: Jambe = [0.15 * h, -2.5 * h, -0.4 * h];
    const j: [Jambe, Jambe] = cote > 0 ? [haut, debout] : [debout, haut];
    const ba: Bras = [-0.6 * h, 0.9], bb: Bras = [0.5 * h, 1.6];
    return { w: 1, jambes: j, bras: cote > 0 ? [ba, bb] : [bb, ba], buste: -0.08, leve: 0.03 * h };
  },
  /** Griffé : genou haut, extension sous le genou puis retour du pied vers le sol. */
  griffes(cote: number, t: number): Posture {
    const p = POSTURES.genoux(cote);
    const avance = Math.sin(Math.PI * t);
    p.jambes![cote > 0 ? 0 : 1] = [1.5 - 1.15*t, .77*avance - .25*t, .28 - .44*t];
    p.buste = -.08;
    return p;
  },
  /** Le bassin reste bas, les deux jambes fléchies pendant le déplacement latéral. */
  chasses(cote: number): Posture {
    const guide: Jambe = [.33, -.18, .04], appui: Jambe = [.19, -.19, 0];
    const bras: Bras = [.08, 1.12];
    return { w: 1, jambes: cote > 0 ? [guide, appui] : [appui, guide], bras: [bras, bras],
      roule: [-.55, -.25], buste: -.12, leve: -.04 };
  },
  /** À chaque réception les deux jambes et les bras échangent leurs rôles sans saut d'angle. */
  bond(t: number, cote: number): Posture {
    const u = Math.max(0, Math.min(1, t)), s = Math.sin(Math.PI * u);
    const phase = Math.cos(Math.PI * u);
    const attaque: Jambe = [.23 + 1.12*s - .04*phase, -.39 - .22*phase + .36*s, .19*s];
    const pousse: Jambe = [.23 - .86*s + .04*phase, -.39 + .22*phase - .85*s, -.48*s];
    const avant: Bras = [.12 + .73*s, 1.42 + .79*s], arriere: Bras = [.12 - 1.02*s, 1.42 - 1.05*s];
    return { w: 1, jambes: cote > 0 ? [attaque, pousse] : [pousse, attaque],
      bras: cote > 0 ? [arriere, avant] : [avant, arriere], buste: -.16, leve: -.045*(1-s) };
  },
};

/** Le geste se fond dans le pas avant et après le temps fort, même si le joueur manque la note. */
export function educatif(type: 'genoux' | 'talons' | 'chasses' | 'griffes', cote: number, phase: number) {
  const u = Math.min(1, Math.max(0, phase));
  const pose = type === 'griffes' ? POSTURES.griffes(cote,u) : POSTURES[type](cote);
  pose.w = Math.sin(Math.PI*u) ** 2;
  return pose;
}

/** Distance cumulée de la montée. Les appuis raccourcissent à mesure que la pente fatigue. */
export function appuiCote(metres: number) {
  return Math.min(60, metres + 1.23 - .39 * metres / 60);
}
