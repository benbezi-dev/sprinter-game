// LES ENTREES DES BOSS — chacun la sienne, et celle de sa culture.
//
// L'auteur, le 06/10 : « les boss doivent avoir des entrees et presentations
// propres a eux et a leurs cultures », puis « une presentation et un
// comportement propre a chacun ». L'entree d'Aurel Manga (entrerEnBoss,
// engine.ts) etait une seule et meme demarche suivie d'un seul geste ; ici,
// chaque boss a sa CHOREGRAPHIE : comment il arrive (en crabe, du ciel, en
// dansant...), le geste qu'il fait a la ligne, et le moment ou il parle.
//
// COMMENT CA BOUGE. Le moteur sait imposer une posture membre par membre
// (`r.posture`, pose() dans sprinter-core.js : angles absolus, 0 le membre vers
// le bas, positif vers l'avant ; le buste negatif vers l'avant ; la tete
// positive le menton leve ; le roulis des bras positif vers l'axe du corps).
// Une choregraphie est une suite de postures-cles dans le temps, que l'on
// interpole ; la marche reprend celle d'Aurel (`r.marche`), le deplacement se
// pose sur `r.d` (le long du couloir), `r.demi` (en travers) et `r.cap` (ou
// regarde le corps). `bras[1]` est le bras droit, celui que la camera voit.
//
// CE QUI MANQUE, ET QUI VIENDRA AVEC LES MAILLAGES TRIPO : les objets — le
// masque de renard, la montre a gousset, le foulard, la torche. Les gestes
// sont deja ceux qui les tiendront.

import { SprinterApp } from '../engine';
import { lieuDuBoss, type Lieu } from './etapes';
import type { Geste } from '../course-3d/gestes';

type V2 = [number, number];
type V3 = [number, number, number];

export type Posture = {
  jambes: [V3, V3];
  bras: [V2, V2];
  buste: number;
  leve: number;
  tete: number;
  roule: V2;
};

/** Debout, au repos : les jambes et les bras de `debout` (attitude(), sprinter-core.js). */
const DEBOUT: Posture = {
  jambes: [[0.07, 0.05, 0], [-0.07, -0.05, 0]],
  bras: [[0.06, 0.28], [0.06, 0.28]],
  buste: 0.02, leve: 0, tete: 0.05, roule: [0, 0],
};

type Partielle = {
  jambes?: [V3, V3]; bras?: [V2, V2]; brasG?: V2; brasD?: V2;
  buste?: number; leve?: number; tete?: number; roule?: V2;
};

/** Une posture complete, a partir du repos et de ce qui change. */
function p(o: Partielle): Posture {
  const bras: [V2, V2] = o.bras ? [o.bras[0], o.bras[1]] : [DEBOUT.bras[0], DEBOUT.bras[1]];
  if (o.brasG) bras[0] = o.brasG;
  if (o.brasD) bras[1] = o.brasD;
  return {
    jambes: o.jambes || DEBOUT.jambes, bras,
    buste: o.buste ?? DEBOUT.buste, leve: o.leve ?? DEBOUT.leve,
    tete: o.tete ?? DEBOUT.tete, roule: o.roule || DEBOUT.roule,
  };
}

const doux = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const mel = (a: number, b: number, u: number) => a + (b - a) * u;

function melanger(a: Posture, b: Posture, u: number): Posture {
  const v2 = (x: V2, y: V2): V2 => [mel(x[0], y[0], u), mel(x[1], y[1], u)];
  const v3 = (x: V3, y: V3): V3 => [mel(x[0], y[0], u), mel(x[1], y[1], u), mel(x[2], y[2], u)];
  return {
    jambes: [v3(a.jambes[0], b.jambes[0]), v3(a.jambes[1], b.jambes[1])],
    bras: [v2(a.bras[0], b.bras[0]), v2(a.bras[1], b.bras[1])],
    buste: mel(a.buste, b.buste, u), leve: mel(a.leve, b.leve, u),
    tete: mel(a.tete, b.tete, u), roule: v2(a.roule, b.roule),
  };
}

/** Une cle : a l'instant `t`, la posture `p` (ou une posture qui vit, fonction du temps). */
type Cle = { t: number; p: Posture | ((t: number) => Posture) };

/** La posture a l'instant `t`, entre les deux cles qui l'encadrent. */
function entre(cles: Cle[], t: number): Posture {
  const at = (c: Cle) => (typeof c.p === 'function' ? c.p(t) : c.p);
  if (t <= cles[0].t) return at(cles[0]);
  for (let i = 1; i < cles.length; i++) {
    if (t <= cles[i].t) {
      const a = cles[i - 1], b = cles[i];
      return melanger(at(a), at(b), doux((t - a.t) / Math.max(1e-6, b.t - a.t)));
    }
  }
  return at(cles[cles.length - 1]);
}

/* ---------------------------------------------------------------------------
   LE DEPLACEMENT
   --------------------------------------------------------------------------- */

// La marche d'Aurel : 1,95 pas par seconde a 1,85 m/s (ENTREE, engine.ts).
const PAS_PAR_S = 1.95, VITESSE_PAS = 1.85;

// Le chemin d'Aurel, pour la meme raison : vu d'en haut et de biais, un
// coureur un couloir plus a l'exterieur se tient a l'ecran juste au-dessus de
// lui. On longe donc ses blocs par l'interieur (`ECART`), et l'on revient dans
// l'axe du couloir a l'approche de la ligne.
const ECART = 1.15, LONGE = -3.2, REJOINT = -1.5;
function ecartDuChemin(depuis: number, d: number): number {
  // Parti pres de la ligne (Kerem, Theo, Jayden), il longe deja ses blocs au premier pas : dans l'axe il marchait dessus,
  // et s'ecarter en cinquante centimetres le faisait pivoter de profil (24/12, vu depuis que la camera montre ses premiers pas).
  const ecarte = depuis > LONGE - 1 ? 1 : doux((d - depuis) / (LONGE - depuis));
  const revient = doux((d - REJOINT) / (0 - REJOINT));
  return -ECART * ecarte * (1 - revient);
}

/** La part du chemin faite a la fraction u du temps : on accelere sur 20 % du temps, on croise, on freine sur 20 %. */
function trapeze(u: number, a = 0.2): number {
  u = Math.max(0, Math.min(1, u));
  const vm = 1 / (1 - a);
  if (u < a) return vm * u * u / (2 * a);
  if (u > 1 - a) return 1 - vm * (1 - u) * (1 - u) / (2 * a);
  return vm * (u - a / 2);
}

/* ---------------------------------------------------------------------------
   LES CLIPS MIXAMO (6/12/2026)
   ---------------------------------------------------------------------------
   L'auteur : « apporte-leur une demarche charismatique et propre a chacun
   lorsqu'ils arrivent sur la piste » et « apporte aux dieux des arrivees
   epiques ». Les clips sont des captures Mixamo (assets-sources/legende/
   entrees-mixamo : les FBX et clips-vers-glb.mjs), poses par course-3d/gestes.ts
   par-dessus la posture : en 3D seulement — le rendu 2D garde ses postures.
   - LA DEMARCHE : son clip joue tant qu'il avance ; le temps du clip avance
     de la distance faite divisee par l'avancee du clip (m/s, mesuree sur son
     bassin). Un fondu laisse sa place au geste à la ligne.
   - LES ARRIVEES : une suite de clips dans le temps, en fondus de 0,3 s.
   --------------------------------------------------------------------------- */

export const CLIPS = 'modeles/legende/entrees-mixamo.glb';
/** La danse de Kouassi (24/12, l'auteur : « une vraie danse coupé-décalé ») : couper-décaler des deux côtés, Kpankaka, puis
 * « C'est moi », lus image par image sur des danseurs et posés sur son squelette, un temps = 0,4 s (Menole, 150 BPM).
 * Sources, partition et générateur : assets-sources/legende/danse-coupe-decale-kouassi. */
export const DANSE_KOUASSI = 'modeles/legende/danse-kouassi.glb';

// Mesures sur les FBX Mixamo. Le swagger couvre deux cycles gauche/droite.
// Les pas sont calés sur la distance depuis le départ, même après une image sautée.
type Pas = { duree: number; avance: number; cycles?: number };
const DEMARCHES = {
  'side-step': { duree: 1.467, avance: 0.596 },
  walking: { duree: 1.033, avance: 1.841 },
  'slide-hip-hop-walk': { duree: 0.967, avance: 1.144 },
  'strut-walking': { duree: 1.433, avance: 0.999 },
  'happy-walk': { duree: 1.1, avance: 1.718 },
  'standard-walk': { duree: 1.167, avance: 1.613 },
  'catwalk-walk-forward': { duree: 1.2, avance: 1.038 },
  'swagger-walk': { duree: 2.8, avance: 0.956, cycles: 2 },
  'walk-with-briefcase': { duree: 1.033, avance: 1.678 },
} satisfies Record<string, Pas>;

type Demarche = {
  nom: keyof typeof DEMARCHES;
  fin: number;
  bas?: boolean;
  haut?: keyof typeof DEMARCHES;
  danse?: number;
};

/** Un clip d'une arrivee : `nom` a partir de l'instant `d` de l'entree, lu depuis `t0` dans le clip, a la vitesse
 * `v` ; `boucle` le fait tourner ; `bassin` : la hauteur du bassin prise au clip (1 a terre, 0 en l'air, ou la
 * posture `leve` porte le corps) ; `f` : la duree du fondu depuis le plan precedent (FONDU sinon). `nom: null` rend
 * la main a la posture. `temps` : la duree d'un temps de la musique du lieu — le clip, dont
 * un temps tombe a `t0`, se cale dessus (`ecartAuTemps`). */
type Plan = { d: number; nom: string | null; t0?: number; v?: number; boucle?: number; bassin?: number; f?: number; masque?: 'haut';
  source?: string; lateral?: boolean; temps?: number };

const FONDU = 0.3;
function lirePlan(nom: string, p: Plan, t: number, w: number, cale = 0): Geste {
  let tc = (p.t0 || 0) + (t - p.d) * (p.v || 1) + (p.temps ? cale : 0);
  if (p.boucle) tc = ((tc % p.boucle) + p.boucle) % p.boucle;
  return { source: p.source || CLIPS, nom, t: Math.max(0, tc), w, bassin: p.bassin ?? 1, doigts: true, masque: p.masque, lateral: p.lateral };
}
/** Les gestes de la suite `plans` a l'instant t : le plan en cours, et le precedent tant que le fondu dure. */
function suite(plans: Plan[], t: number, cale = 0): Geste[] {
  let i = -1;
  for (let k = 0; k < plans.length; k++) if (t >= plans[k].d) i = k;
  if (i < 0) return [];
  const out: Geste[] = [];
  const cur = plans[i], prev = plans[i - 1];
  const u = prev ? doux((t - cur.d) / (cur.f || FONDU)) : 1;
  if (prev && prev.nom && u < 1) out.push(lirePlan(prev.nom, prev, t, 1, cale));
  if (cur.nom) {
    // Les rotations se fondent successivement, les décalages de hauteur s'ajoutent.
    // Réduire celui qui sort évite de cumuler les deux flexions à la réception.
    if (out.length) out[0].bassin = (prev.bassin ?? 1) * (1 - u);
    out.push(lirePlan(cur.nom, cur, t, u, cale));
  }
  else if (out.length) out[0].w = 1 - u;      // (le dernier clip s'efface sur la posture)
  return out;
}

/** Ce qui manque a la danse, lue a l'instant `tc`, pour tomber sur les temps de la musique ENTENDUE (s, au plus un
 * demi-temps en plus ou en moins). Le morceau part pendant le chargement : l'ecart change a chaque partie. `null` sans
 * le son, ou quand un autre morceau que celui du lieu joue. */
function ecartAuTemps(cle: string, temps: number, tc: number): number | null {
  const A = (SprinterApp as any).Audio_;
  if (!A || !A.on || !A.src || !A.ctx || A.ctx.state !== 'running' || A.cur !== 'legende_' + cle) return null;
  const e = (A.ctx.currentTime - (A.ctx.outputLatency || 0) - A.depuis - tc) / temps;
  return (e - Math.round(e)) * temps;
}

/**
 * Marcher de `depuis` a `vers` entre les instants t0 et t1 : la position le long
 * du couloir, en travers, l'orientation du corps et le pas. Rend le poids de
 * la marche (1 en chemin, 0 avant et apres).
 */
function marcher(r: any, t: number, dt: number, t0: number, t1: number, depuis: number, vers: number,
                 chemin = true): number {
  const u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
  // depart et arrivee adoucis : on ne se met pas en marche d'un coup. (6/12 : un trapeze plutot que doux() —
  // une vitesse de croisiere, que le pas du clip Mixamo suit sans patiner ; doux() montait a 1,5 fois la moyenne.)
  const avant = r.d;
  r.d = mel(depuis, vers, trapeze(u));
  const v = dt > 0 ? Math.abs(r.d - avant) / dt : 0;
  if (chemin) {
    const pente = (ecartDuChemin(depuis, r.d + 0.05) - ecartDuChemin(depuis, r.d - 0.05)) / 0.1;
    r.demi = ecartDuChemin(depuis, r.d);
    r.cap = Math.atan(pente);
  }
  r.marcheT = (r.marcheT || 0) + dt * Math.PI * PAS_PAR_S * (v / VITESSE_PAS);
  return t >= t0 && t < t1 ? 1 : 0;
}

/* ---------------------------------------------------------------------------
   LES DIX CHOREGRAPHIES
   ---------------------------------------------------------------------------
   `duree` : quand le boss rend la main au decompte. `bulle` : la fenetre ou il
   parle. `plan` / `visee` : le cadrage, quand celui d'Aurel ne convient pas
   (celui qui descend du ciel doit se voir AVANT de toucher la piste).
   `jouer(r, t, dt)` pose le corps a l'instant t.
--------------------------------------------------------------------------- */

type Choregraphie = {
  duree: number;
  bulle: [number, number];
  plan?: number;
  visee?: number;
  jouer: (r: any, t: number, dt: number) => void;
  /** sa demarche Mixamo (DEMARCHES) ; `bas` : les jambes seules, ses bras gardent la posture */
  demarche?: Demarche;
  /** son arrivee en clips Mixamo (les dieux) */
  plans?: Plan[];
  /** il tient sa derniere pose : la camera le quitte en coupe franche (course-3d/camera.ts) */
  coupe?: boolean;
};

/** Le geste d'Aurel, en posture : le bras droit tendu vers l'arrivee. */
const POINTE = p({ jambes: [[0.09, 0.07, 0], [-0.09, -0.07, 0]], brasG: [-0.04, 0.14], brasD: [1.66, 1.70],
                   buste: 0.04, tete: 0.14 });

/** Poser le corps : la posture `pose`, au poids `w`, et la marche au poids `wm`. */
function poser(r: any, pose: Posture, w: number, wm = 0) {
  r.posture = { w, ...pose };
  r.marche = wm;
  r.pointe = 0;
  r.debout = 0;
}

const CHOREGRAPHIES: Record<string, Choregraphie> = {

  // KOUASSI « LE CRABE » — San-Pedro. Il arrive de cote, accroupi, les deux
  // bras en pinces qui claquent, en petits pas chasses : le crabe de la plage.
  // A la ligne il se tourne vers nous et DANSE le coupe-decale (24/12), jusqu'a « C'est moi », la main sur le coeur.
  crabe: {
    duree: 8, bulle: [5.9, 8], coupe: true, demarche: { nom: 'side-step', fin: 1.2, bas: true },
    plans: [
      { d: 0, nom: null },   // (le crabe d'abord : la danse entre en fondu)
      { d: 1.2, nom: 'coupe_decale', source: DANSE_KOUASSI, t0: 0.2, lateral: true, f: 0.25, temps: 0.4 },   // (sa pose de fin tient jusqu'a la coupe de la camera)
    ],
    jouer(r, t, dt) {
      const pince = (u: number): Posture => {
        const pas = Math.sin(u * Math.PI * 2 * 3.0);
        const clac = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 4.0);
        return p({
          jambes: [[0.55 + 0.12 * pas, -0.30 + 0.10 * pas, 0.12], [0.45 - 0.12 * pas, -0.42 - 0.10 * pas, 0.12]],
          bras: [[1.25, 2.35], [1.25, 2.35]], roule: [-0.30 + 0.30 * clac, 0.70 * clac],
          buste: -0.18, leve: -0.10 + 0.015 * Math.abs(pas), tete: 0.10,
        });
      };
      const cles: Cle[] = [
        { t: 0, p: pince }, { t: 1.45, p: pince }, { t: 1.75, p: DEBOUT },   // (les pinces passent aux coupes sans que les bras retombent)
      ];
      // en travers du couloir, face a la camera, de -1,2 m jusqu'a la ligne (6/12 : plus court et plus lent
      // qu'avant, -5 m en 2,6 s : le pas chasse Mixamo avance de 0,6 m/s, il aurait mouline)
      const u = Math.max(0, Math.min(1, t / 1.2));
      r.d = mel(-1.2, 0, trapeze(u));
      r.demi = 0;
      r.cap = mel(-1.30, -0.36, doux((t - 0.85) / 0.4));   // (il danse face a la camera)
      poser(r, entre(cles, t), 1);
    },
  },

  // SORA KANZAKI « KITSUNE » — Kyoto. Arrêt net, garde debout, rei puis regard.
  // Le bassin pivote avec le dos. Les angles absolus des bras reculent avec
  // les épaules pour maintenir les mains le long des cuisses pendant le salut.
  reverence: {
    duree: 7.6, bulle: [5.4, 7.6], demarche: { nom: 'walking', fin: 3.6 },
    jouer(r, t, dt) {
      const wm = marcher(r, t, dt, 0, 3.6, -6.2, 0);
      const droit = (tete: number) => p({ jambes: [[0, 0, 0], [0, 0, 0]],
        bras: [[-0.03, 0.06], [-0.03, 0.06]], roule: [0.15, -0.025], buste: -0.10, tete });
      const rei = p({ jambes: [[0.06, 0.025, 0], [0.06, 0.025, 0]],
        bras: [[-0.69, -0.39], [-0.69, -0.39]], roule: [0.17, -0.025], buste: -0.87, tete: 0.04 });
      const cles: Cle[] = [
        { t: 3.6, p: droit(0.10) }, { t: 4.10, p: droit(0.10) },
        { t: 4.78, p: rei }, { t: 5.74, p: rei },
        { t: 6.52, p: droit(0.025) }, { t: 6.74, p: droit(0.025) },
        { t: 7.08, p: droit(0.18) }, { t: 7.22, p: droit(0.18) }, { t: 7.56, p: DEBOUT },
      ];
      const arret = doux((t - 3.25) / 0.35);
      poser(r, entre(cles, t), arret, wm * (1 - arret));
    },
  },

  // DAMION CLARKE « TALLAWAH » — Kingston. Il arrive en rebondissant, puis
  // avance en pas de dancehall : les genoux qui plient sur le temps, les
  // epaules qui roulent, les bras qui balancent devant lui. Deux tapes sur la
  // poitrine, et il montre la ligne.
  dancehall: {
    duree: 6.8, bulle: [4.4, 6.6], demarche: { nom: 'slide-hip-hop-walk', fin: 4.4, danse: 2.4 },
    jouer(r, t, dt) {
      let wm = 0;
      if (t < 2.4) wm = marcher(r, t, dt, 0, 2.4, -4.6, -2.0);
      else {
        const u = doux((t - 2.4) / 2.0);
        r.d = mel(-2.0, 0, u);
        r.demi = mel(ecartDuChemin(-4.6, -2.0), 0, u);
        r.cap = 0;
      }
      const pas = (s: number): Posture => {
        const w = s * Math.PI * 2 * 2.0;
        const rebond = Math.abs(Math.sin(w));
        const tape = Math.max(0, Math.sin(w / 2));
        return p({
          jambes: [[0.20 + 0.18 * rebond + 0.15 * tape, -0.20 - 0.10 * rebond, 0.05],
                   [0.15 + 0.18 * rebond, -0.25 - 0.10 * rebond - 0.15 * (1 - tape), 0.05]],
          bras: [[0.45 * Math.sin(w), 0.45 * Math.sin(w) + 1.50], [-0.45 * Math.sin(w), -0.45 * Math.sin(w) + 1.50]],
          roule: [0.15, 0.35], buste: -0.10 + 0.06 * Math.sin(w), leve: -0.06 - 0.04 * rebond,
          tete: 0.12 + 0.05 * Math.sin(w),
        });
      };
      const poitrine = (s: number): Posture => p({
        brasD: [0.50, 2.20 + 0.20 * Math.abs(Math.sin((s - 4.6) * Math.PI * 2 * 2.2))], roule: [0.25, 0.95], tete: 0.10,
      });
      const cles: Cle[] = [
        { t: 2.4, p: pas }, { t: 4.4, p: pas }, { t: 4.7, p: poitrine }, { t: 5.5, p: poitrine },
        { t: 5.9, p: POINTE }, { t: 6.4, p: POINTE }, { t: 6.8, p: DEBOUT },
      ];
      poser(r, entre(cles, t), t < 2.2 ? 0 : doux((t - 2.2) / 0.3), wm);
    },
  },

  // KEREM AYDIN « ZEYBEK » — Izmir. La danse de la mer Egee : les bras
  // ouverts comme un aigle, un pas lent, une claque sur la cuisse, un genou a
  // terre — puis il se releve, et montre la ligne.
  zeybek: {
    duree: 7.4, bulle: [5.1, 7.2], demarche: { nom: 'strut-walking', fin: 2.8 },
    jouer(r, t, dt) {
      const wm = marcher(r, t, dt, 0, 2.8, -3.2, 0);
      // Le roulis écarte les bras autour de l'axe de course. Avec un bras déjà
      // pointé droit devant (1,55 rad), ce roulis n'écartait presque plus le coude.
      const ailes: Partielle = { bras: [[0.08, 0.32], [0.08, 0.32]], roule: [1.35, 1.85], buste: 0.04, tete: 0.15 };
      const aigle = p(ailes);
      const leve = p({ ...ailes, jambes: [[0.60, 0.10, 0], [-0.04, -0.04, 0]], tete: 0.18 });
      const claque = p({ brasG: [0.08, 0.32], brasD: [0.08, 0.22], roule: [1.35, 1.85], tete: 0.05 });
      // Angles absolus dans le plan de la piste. La pointe arrière bascule
      // pendant la descente, le talon reste au-dessus du genou. Le tibia
      // remonte de 20° du genou vers la cheville et le pied continue vers l'arrière.
      const bas = p({ ...ailes, jambes: [[1.785, 0, 0], [-0.05, -1.914, -2.05]], leve: -0.46, tete: 0.18 });
      // Pendant la bascule sur les orteils, le talon doit monter avant que le
      // bassin ne descende. Courbe du tibia mesurée sur les deux pointes de
      // Kerem à intervalles de 10 % du pliage (5 % sur la première partie).
      const plier = (u: number) => {
        const pose = melanger(aigle, bas, u);
        const tibia = [0.05, 0.272, 0.43, 0.697, 0.913, 1.109, 1.286, 1.445, 1.587, 1.713, 1.822, 1.914];
        const rang = u < 0.1 ? 20 * u : 1 + 10 * u;
        const i = Math.min(tibia.length - 2, Math.floor(rang));
        pose.jambes[1][1] = -mel(tibia[i], tibia[i + 1], rang - i);
        return pose;
      };
      const cles: Cle[] = [
        { t: 2.8, p: DEBOUT }, { t: 3.2, p: DEBOUT }, { t: 3.9, p: aigle }, { t: 4.3, p: leve },
        { t: 4.6, p: aigle }, { t: 4.75, p: claque }, { t: 5.0, p: aigle }, { t: 5.6, p: bas },
        { t: 6.1, p: bas }, { t: 6.6, p: aigle }, { t: 6.9, p: POINTE }, { t: 7.3, p: DEBOUT },
      ];
      const pose = t >= 5 && t <= 6.6 ? plier(doux((t - 5) / 0.6) * doux((6.6 - t) / 0.5)) : entre(cles, t);
      poser(r, pose, t < 2.6 ? 0 : doux((t - 2.6) / 0.3), wm);
    },
  },

  // MARC PUIG « TRENCADIS » — Barcelone. Il arrive d'un bon pas et leve la main
  // ouverte tout la-haut : le geste de l'enxaneta, l'enfant qui grimpe au
  // sommet du castell et le couronne (« fer l'aleta »). Il la tient, l'agite
  // un peu, et la redescend.
  enxaneta: {
    duree: 6.2, bulle: [3.6, 6.0], demarche: { nom: 'happy-walk', fin: 2.8 },
    jouer(r, t, dt) {
      const wm = marcher(r, t, dt, 0, 2.8, -5.0, 0);
      const haut = (s: number): Posture => p({
        jambes: [[0.04, 0.04, -0.18], [-0.04, -0.04, -0.18]],
        brasD: [3.0, 3.08 + 0.12 * Math.sin(s * Math.PI * 2 * 1.6)], brasG: [0.05, 0.22],
        buste: 0.06, leve: 0.03, tete: 0.22,
      });
      const cles: Cle[] = [
        { t: 2.8, p: DEBOUT }, { t: 3.3, p: DEBOUT }, { t: 3.8, p: haut }, { t: 5.4, p: haut }, { t: 5.9, p: DEBOUT },
      ];
      poser(r, entre(cles, t), t < 2.6 ? 0 : doux((t - 2.6) / 0.3), wm);
    },
  },

  // YASSINE BENALI « L'ATLAS » — Casablanca. Grand et calme : la main droite
  // sur le coeur, un signe de tete vers les tribunes, puis la main en visiere,
  // le regard au loin — l'homme des montagnes qui regarde le sommet, ici
  // l'arrivee.
  atlas: {
    duree: 7.2, bulle: [4.0, 6.8], demarche: { nom: 'standard-walk', fin: 3.4 },
    jouer(r, t, dt) {
      const wm = marcher(r, t, dt, 0, 3.4, -5.6, 0);
      const coeur = p({ brasD: [0.45, 2.25], roule: [0.25, 0.95], tete: 0.06 });
      const salut = p({ brasD: [0.45, 2.25], roule: [0.25, 0.95], tete: -0.24, buste: -0.08 });
      const visiere = p({ brasD: [1.95, 3.45], roule: [0.35, 0.60], tete: 0.14, buste: 0.04 });
      const cles: Cle[] = [
        { t: 3.4, p: DEBOUT }, { t: 3.8, p: DEBOUT }, { t: 4.3, p: coeur }, { t: 4.6, p: salut },
        { t: 4.9, p: coeur }, { t: 5.2, p: coeur }, { t: 5.6, p: visiere }, { t: 6.6, p: visiere },
        { t: 7.0, p: DEBOUT },
      ];
      poser(r, entre(cles, t), t < 3.2 ? 0 : doux((t - 3.2) / 0.3), wm);
    },
  },

  // CHIDI OKAFOR « ZUMA » — Abuja. Il arrive en marchant, puis en dansant :
  // quelques pas de legwork, les jambes qui lancent tour a tour, les epaules
  // qui rebondissent. Il s'arrete, montre le ciel, puis la ligne.
  legwork: {
    duree: 6.4, bulle: [4.2, 6.4], demarche: { nom: 'happy-walk', haut: 'strut-walking', fin: 3.6, danse: 1.3 },
    jouer(r, t, dt) {
      // il marche jusqu'a -3 m, puis avance en dansant jusqu'a la ligne
      let wm = 0;
      if (t < 1.3) wm = marcher(r, t, dt, 0, 1.3, -5.3, -3.0);
      else {
        const u = doux((t - 1.3) / 2.3);
        r.d = mel(-3.0, 0, u);
        r.demi = mel(ecartDuChemin(-5.3, -3.0), 0, u);
        r.cap = 0;
      }
      const danse = (s: number): Posture => {
        const w = s * Math.PI * 2 * 2.2;
        const a = Math.max(0, Math.sin(w)), b = Math.max(0, Math.sin(w + Math.PI));
        return p({
          jambes: [[0.10 + 0.45 * a, 0.10 + 0.45 * a - 0.90 * a, -0.10 * a],
                   [0.10 + 0.45 * b, 0.10 + 0.45 * b - 0.90 * b, -0.10 * b]],
          bras: [[0.35 * Math.sin(w), 0.35 * Math.sin(w) + 1.40], [-0.35 * Math.sin(w), -0.35 * Math.sin(w) + 1.40]],
          roule: [0.10, 0.30], buste: -0.06 + 0.05 * Math.sin(2 * w),
          leve: -0.03 + 0.025 * Math.abs(Math.sin(w)), tete: 0.10,
        });
      };
      const ciel = p({ brasD: [2.9, 3.0], tete: 0.30, buste: 0.06 });
      const cles: Cle[] = [
        { t: 1.3, p: danse }, { t: 3.6, p: danse }, { t: 4.0, p: DEBOUT }, { t: 4.4, p: ciel },
        { t: 5.0, p: ciel }, { t: 5.4, p: POINTE }, { t: 5.9, p: POINTE }, { t: 6.3, p: DEBOUT },
      ];
      poser(r, entre(cles, t), t < 1.1 ? 0 : doux((t - 1.1) / 0.3), wm);
    },
  },

  // THEO GARNIER « LE DANDY » — Paris. Il flane jusqu'a la ligne, ajuste son
  // foulard des deux mains, leve un pied derriere lui pour verifier le reflet
  // de sa pointe, et hoche la tete, satisfait.
  dandy: {
    duree: 7.8, bulle: [5.6, 7.6], demarche: { nom: 'catwalk-walk-forward', fin: 3.6 },
    jouer(r, t, dt) {
      const wm = marcher(r, t, dt, 0, 3.6, -3.8, 0);
      const foulard = (s: number): Posture => p({
        bras: [[0.85, 2.65 + 0.08 * Math.sin(s * 18)], [0.85, 2.65 - 0.08 * Math.sin(s * 18)]],
        roule: [0.30, 1.00], tete: 0.12,
      });
      // Angle absolu de la pointe. La cheville relâchée prolonge le tibia de 13°.
      const semelle = p({ jambes: [[0.03, 0.03, 0], [-0.12, -1.75, -1.98]], brasD: [0.50, 0.70], brasG: [0.15, 0.35],
                          buste: 0.05, tete: -0.38 });
      const fier = p({ tete: 0.14, buste: 0.05 });
      const cles: Cle[] = [
        { t: 3.6, p: DEBOUT }, { t: 4.0, p: DEBOUT }, { t: 4.4, p: foulard }, { t: 5.2, p: foulard },
        { t: 5.7, p: semelle }, { t: 6.7, p: semelle }, { t: 7.0, p: p({ tete: -0.10 }) }, { t: 7.3, p: fier },
        { t: 7.7, p: DEBOUT },
      ];
      poser(r, entre(cles, t), t < 3.4 ? 0 : doux((t - 3.4) / 0.3), wm);
    },
  },

  // JAYDEN BROOKS « EMPIRE » — New York. Il arrive en patron, puis prend la
  // pose de la statue de la Liberte : le bras droit tendu au ciel, comme la
  // torche, l'autre serrant la tablette contre lui. Il la tient, puis montre
  // l'arrivee.
  liberte: {
    duree: 7.2, bulle: [4.3, 6.6], demarche: { nom: 'swagger-walk', fin: 3.4 },
    jouer(r, t, dt) {
      const wm = marcher(r, t, dt, 0, 3.4, -3.4, 0);
      const statue = p({ brasD: [2.85, 3.05], brasG: [0.55, 2.00], roule: [0.15, 0.85], tete: 0.18, buste: 0.05,
                         jambes: [[0.10, 0.06, 0], [-0.10, -0.06, 0]] });
      const cles: Cle[] = [
        { t: 3.4, p: DEBOUT }, { t: 3.8, p: DEBOUT }, { t: 4.3, p: statue }, { t: 5.9, p: statue },
        { t: 6.3, p: POINTE }, { t: 6.7, p: POINTE }, { t: 7.1, p: DEBOUT },
      ];
      poser(r, entre(cles, t), t < 3.2 ? 0 : doux((t - 3.2) / 0.3), wm);
    },
  },

  // OLIVER HART « BIG BEN » — Londres. Un pas mesure jusqu'a la ligne ; il tire
  // sa montre a gousset, la regarde, la referme d'un coup sec, puis salue d'un
  // chapeau qu'il n'a pas.
  montre: {
    duree: 7.0, bulle: [5.3, 7.0], demarche: { nom: 'walk-with-briefcase', fin: 3.4 },
    jouer(r, t, dt) {
      const wm = marcher(r, t, dt, 0, 3.4, -5.7, 0);
      const lit = p({ brasD: [0.55, 1.55], roule: [0.15, 0.55], tete: -0.32 });
      const ferme = p({ brasD: [0.30, 0.60], roule: [0.05, 0.20], tete: 0.02 });
      const chapeau = p({ brasD: [1.85, 3.35], roule: [0.30, 0.50], tete: -0.12 });
      const salue = p({ brasD: [1.70, 2.40], roule: [0.20, 0.30], tete: 0.06 });
      const cles: Cle[] = [
        { t: 3.4, p: DEBOUT }, { t: 3.7, p: DEBOUT }, { t: 4.2, p: lit }, { t: 5.15, p: lit },
        // le coup sec : quinze centiemes
        { t: 5.30, p: ferme }, { t: 5.6, p: ferme }, { t: 6.0, p: chapeau }, { t: 6.3, p: salue },
        { t: 6.8, p: DEBOUT },
      ];
      poser(r, entre(cles, t), t < 3.2 ? 0 : doux((t - 3.2) / 0.3), wm);
    },
  },

  // LES DIEUX (6/12 : « apporte aux dieux des arrivees epiques ») — chacun arrive sur une suite de clips Mixamo
  // (`plans`) ; la posture ne garde que ce que le clip ne sait pas faire : la hauteur dans le ciel (`leve`), le
  // rendu 2D. Au sol, `leve` reste a 0 : la hauteur du bassin vient du clip (bassin 1), sinon le corps
  // descendrait deux fois.

  // HERMES « LE MESSAGER » — la ligne de Karman. Il plonge du ciel en vol, les
  // bras devant lui ; a deux metres du sol il se redresse, tombe, se recoit en
  // flechissant, et leve les deux poings : la victoire, avant meme la course.
  descente: {
    duree: 6.2, bulle: [2.6, 5.9], plan: 1.5, visee: -0.6,
    plans: [
      // (vu le 6/12 : le vol tenu jusqu'au sol le posait a plat ventre sur la piste ; il se redresse donc en l'air,
      // la chute lue au ralenti jusqu'au contact, ou la posture le pose — puis la reception a vitesse normale)
      { d: 0, nom: 'flying', t0: 1.0, boucle: 2.633, bassin: 0 },
      { d: 0.85, nom: 'falling-to-landing', t0: 0, v: 0.55, bassin: 0 },
      { d: 1.5, nom: 'falling-to-landing', t0: 0.36, bassin: 1 },
      { d: 2.4, nom: 'victory', t0: 0.6, bassin: 1 },
      { d: 5.8, nom: null },
    ],
    jouer(r, t) {
      r.d = 0; r.demi = 0; r.cap = 0;
      const vol = (s: number): Posture => p({
        jambes: [[0.05, 0.05, -0.45], [-0.05, -0.05, -0.45]],
        bras: [[2.3, 2.5], [2.3, 2.5]], roule: [-0.55, -0.20], buste: 0.04, tete: 0.10,
        leve: 3.2 * (1 - doux(s / 1.5)),
      });
      const poings = p({ bras: [[2.7, 2.6], [2.7, 2.6]], roule: [-0.30, -0.10], tete: 0.22 });
      const cles: Cle[] = [
        { t: 0, p: vol }, { t: 1.5, p: vol }, { t: 1.8, p: p({ jambes: [[0.35, -0.30, 0], [0.30, -0.35, 0]] }) },
        { t: 2.4, p: DEBOUT }, { t: 2.8, p: poings }, { t: 5.4, p: poings }, { t: 6.0, p: DEBOUT },
      ];
      poser(r, entre(cles, t), 1);
    },
  },

  // SUN WUKONG « LE ROI SINGE » — l'Olympe. Il descend du ciel assis en
  // tailleur, en meditation, comme sur son nuage ; a un metre il se lache et
  // s'ecrase en heros, un genou et un poing a terre, se releve, et se frappe la
  // poitrine en defiant la piste.
  nuage: {
    duree: 5.8, bulle: [2.6, 5.5], plan: 1.6, visee: -0.6,
    plans: [
      { d: 0, nom: 'floating', boucle: 3.6, bassin: 0 },
      { d: 1.15, nom: 'hard-landing', t0: 0, bassin: 1 },
      { d: 2.6, nom: 'chest-thump', t0: 0, bassin: 1 },
      { d: 5.4, nom: null },
    ],
    jouer(r, t) {
      r.d = 0; r.demi = 0; r.cap = 0;
      const vol = (s: number): Posture => p({
        jambes: [[0.95, -0.35, 0.1], [0.85, -0.45, 0.1]], bras: [[1.0, 1.8], [1.0, 1.8]],
        roule: [-0.4, 0], buste: -0.20, tete: 0.15, leve: 2.6 * (1 - doux(s / 1.25)),
      });
      const poitrine = p({ brasD: [0.50, 2.20], brasG: [0.50, 2.20], roule: [0.25, 0.95], tete: 0.12 });
      const cles: Cle[] = [
        { t: 0, p: vol }, { t: 1.25, p: vol }, { t: 1.5, p: p({ jambes: [[0.5, -0.4, 0], [0.45, -0.45, 0]] }) },
        { t: 2.6, p: DEBOUT }, { t: 3.0, p: poitrine }, { t: 5.0, p: poitrine }, { t: 5.6, p: DEBOUT },
      ];
      poser(r, entre(cles, t), 1);
    },
  },

  // ANANSI « L'ARAIGNEE » — l'Olympe. Il descend du ciel au bout de son fil,
  // pendu par les mains, les jambes qui se balancent ; il lache, se recoit
  // sans un bruit, agite l'index — on ne l'y prendra pas —, et salue, la main
  // sur le coeur.
  fil: {
    duree: 6.6, bulle: [3.4, 6.4], plan: 1.5, visee: -0.6,
    plans: [
      { d: 0, nom: 'swinging', t0: 0.2, v: 0.6, boucle: 1.967, bassin: 0 },
      // (« Swing To Land » se recoit sur un rebord a 1,8 m : accroupi, il flottait au-dessus de la piste — vu le 6/12 ;
      // la reception est donc celle d'une chute, au sol)
      { d: 2.45, nom: 'falling-to-landing', t0: 0.3, bassin: 1 },
      { d: 3.1, nom: 'taunt-gesture', t0: 0, bassin: 1 },
      { d: 4.9, nom: null },
    ],
    jouer(r, t) {
      r.d = 0; r.demi = 0; r.cap = 0;
      const fil = (s: number): Posture => p({
        jambes: [[0.02, 0.02, -0.40], [-0.02, -0.02, -0.40]], bras: [[3.0, 3.1], [3.0, 3.1]],
        roule: [0.25, 0.10], tete: 0.05, leve: 3.4 * (1 - doux(s / 2.6)),
      });
      const index = (s: number): Posture => p({
        brasD: [0.60, 2.55 + 0.18 * Math.sin((s - 3.0) * Math.PI * 2 * 3.0)], roule: [0.10, 0.20], tete: 0.10,
      });
      const salut = p({ brasD: [0.45, 2.25], roule: [0.25, 0.95], buste: -0.18, tete: -0.20 });
      const cles: Cle[] = [
        { t: 0, p: fil }, { t: 2.6, p: fil }, { t: 3.0, p: DEBOUT }, { t: 3.3, p: index }, { t: 4.5, p: index },
        { t: 4.9, p: salut }, { t: 5.8, p: salut }, { t: 6.4, p: DEBOUT },
      ];
      poser(r, entre(cles, t), 1);
    },
  },

  // INTI « LE SOLEIL » — l'Olympe. A genoux a la ligne quand la camera
  // arrive, la tete baissee ; il se leve lentement, comme le soleil, puis
  // ouvre les deux bras au ciel, poings serres, et les y tient.
  soleil: {
    duree: 7.0, bulle: [3.4, 6.8], plan: 1.7,
    plans: [
      // Le genou et les pointes suivent les proportions d'Inti. Le clip de
      // victoire prend le relais debout, après son impulsion en arrière.
      { d: 0, nom: 'kneeling', masque: 'haut' },
      { d: 1.42, nom: null, f: 0.92 },
      { d: 2.86, nom: 'victory', t0: 0.79, f: 0.64, masque: 'haut' },
      { d: 3.5, nom: 'victory', t0: 1.43, f: 0.36 },
      { d: 6.6, nom: null },
    ],
    jouer(r, t) {
      r.d = 0; r.demi = 0; r.cap = 0;
      const genou = p({ jambes: [[1.79, 0, 0], [-0.05, -1.923, -2.05]], bras: [[0.56, 1.14], [0.18, 0.56]],
                        leve: -0.46, buste: -0.34, tete: -0.16 });
      const debout = p({ buste: -0.12, tete: 0.09, bras: [[0.20, 0.74], [0.20, 0.74]] });
      const leve = p({ bras: [[2.55, 2.85], [2.55, 2.85]], roule: [-0.55, -0.25], buste: -0.08, tete: 0.24 });
      const cles: Cle[] = [
        { t: 0, p: genou }, { t: 1.4, p: genou }, { t: 3.2, p: debout }, { t: 3.8, p: leve }, { t: 6.4, p: leve },
        { t: 6.9, p: DEBOUT },
      ];
      const pose = entre(cles, t);
      if (t > 1.4 && t < 3.2) {
        // Déplier la jambe de devant avant de ramener le talon arrière.
        const u = doux((3.2 - t) / 1.8);
        // Contacts des deux pointes d'Inti, échantillonnés selon le pliage du genou.
        const tibia = [0.05, 0.315, 0.459, 0.718, 0.931, 1.125, 1.301, 1.459, 1.60, 1.725, 1.832, 1.923];
        const rang = u < 0.1 ? 20 * u : 1 + 10 * u;
        const i = Math.min(tibia.length - 2, Math.floor(rang));
        pose.jambes[1][1] = -mel(tibia[i], tibia[i + 1], rang - i);
      }
      poser(r, pose, 1);
    },
  },

  // ZENITH « L'ASTRE » — l'apotheose. Il descend de tres haut, lentement,
  // flottant, en meditation. Il se pose et ouvre les bras en V.
  astre: {
    duree: 6.0, bulle: [3.4, 5.8], plan: 1.35, visee: -0.4,
    plans: [
      { d: 0, nom: 'floating', boucle: 3.6, bassin: 0 },
      { d: 2.7, nom: 'falling-to-landing', t0: 0.2, bassin: 1 },
      // Le clip de pose ne contient qu’une image, pieds en l’air. Retour au V du jeu dès la réception.
      { d: 3.36, nom: null, f: 0.68 },
    ],
    jouer(r, t) {
      r.d = 0; r.demi = 0; r.cap = 0;
      const chute = (s: number): Posture => p({
        jambes: [[0.02, 0.02, -0.40], [-0.02, -0.02, -0.40]],
        bras: [[0.30, 0.40], [0.30, 0.40]], roule: [-0.30, 0], tete: -0.10,
        leve: 5.0 * (1 - doux(s / 2.9)),
      });
      const v = p({ jambes: [[0.12, 0.08, -0.15], [-0.12, -0.08, -0.15]], bras: [[2.6, 2.9], [2.6, 2.9]],
                    roule: [-0.50, -0.20], tete: 0.28, buste: 0.08, leve: 0.03 });
      const cles: Cle[] = [
        { t: 0, p: chute }, { t: 2.9, p: chute }, { t: 3.4, p: v }, { t: 5.2, p: v }, { t: 5.8, p: DEBOUT },
      ];
      poser(r, entre(cles, t), 1);
    },
  },
};

/* ---------------------------------------------------------------------------
   LES SEPT, A DION (25/12/2026)
   ---------------------------------------------------------------------------
   On les connait deja : pas d'arrivee en marchant, sept fois sept secondes. Ils attendent derriere la ligne, et la camera
   passe de l'un a l'autre en coupe franche, du moins rapide au meneur ; chacun fait LE geste qui l'a fait connaitre,
   pris dans sa propre entree. Le meneur garde l'image plus longtemps et parle pour tous.
   `TRANCHE` : l'instant de sa choregraphie ou commence son geste.
   --------------------------------------------------------------------------- */
const TRANCHE: Record<string, number> = {
  crabe: 2.2,         // Kouassi : le coupe-decale
  reverence: 4.15,    // Sora : le salut
  dancehall: 2.9,     // Damion : les pas de dancehall
  zeybek: 5.0,        // Kerem : le genou a terre
  enxaneta: 3.6,      // Marc : la main tout la-haut
  atlas: 5.3,         // Yassine : la main en visiere, vers le sommet
  legwork: 2.0,       // Chidi : le legwork
  dandy: 4.3,         // Theo : le foulard
  liberte: 4.0,       // Jayden : la torche
  montre: 4.2,        // Oliver : la montre
};
export const TRANCHE_S = 1.15, MENEUR_S = 2.6;
export const dureeReunie = (n: number) => (n - 1) * TRANCHE_S + MENEUR_S;

/** L'entree des sept (legende.ts, lancerLEtape). Meme contrat que entreeDe : `coureur` change en route, la camera suit. */
export function entreeReunie(l: Lieu): any {
  const ordre = [...l.plateau].reverse().concat(l.boss).map(nom => lieuDuBoss(nom)!).filter(Boolean);
  const E: any = { coureur: ordre[0].boss, plan: undefined, visee: undefined, cle: l.entree, t: -Infinity, duree: dureeReunie(ordre.length),
                   coupe: true, reunis: true, sourceGestes: [CLIPS, ...new Set(ordre.flatMap(sourcesDe))] };
  let i = 0, debut = 0, vu: any = null;
  const rendre = (r: any) => {
    r.posture = null; r.marche = 0; r.pointe = 0; r.geste3D = null; r.attitudeBoss = null; r.d = 0; r.demi = 0; r.cap = 0; r.v = 0;
    const G = SprinterApp.G;
    if (G.presente === r) { G.presente = null; G.presBulle = null; }
  };
  E.jouer = (r: any, avD: any, dt: number) => {
    if (E.attente && E.plan0 === undefined && (avD.t || 0) > 6) E.plan0 = -E.attente;      // (voir entreeDe)
    const t = E.attente ? (avD.t || 0) - (E.plan0 === undefined ? Infinity : E.plan0) - E.attente : (avD.t || 0);
    E.t = t;
    avD.reste = 99;
    if (t < 0 || !isFinite(t)) return;
    const G = SprinterApp.G, dernier = i === ordre.length - 1;
    // (la camera du moteur garde le couloir de celui qu'elle a vise : elle se repose sur le nouveau)
    if (vu !== r) { vu = r; debut = t; G.viseCamera = null; }
    const u = t - debut;
    // SON CORPS N'EST PAS VENU (reseau lent ; course-3d/entree-boss.ts, pasEncoreLa) : on ne presente pas un couloir vide
    if (u >= (dernier ? MENEUR_S : r.pasLa ? 0 : TRANCHE_S)) {
      rendre(r);
      if (dernier) { avD.reste = 0; return; }
      i += 1;
      E.coureur = ordre[i].boss;
      return;
    }
    const qui = ordre[i], ch = CHOREGRAPHIES[qui.entree], tc = Math.min(ch.duree - 0.05, TRANCHE[qui.entree] + u);
    ch.jouer(r, tc, dt);
    r.d = 0; r.demi = 0; r.v = 0; r.marche = 0;                      // (sur sa ligne : son geste, sans son chemin)
    if (qui.entree !== 'crabe') r.cap = 0;                          // (Kouassi danse tourne vers la camera)
    const gestes = ch.plans ? suite(ch.plans, tc) : [];
    r.geste3D = gestes.length ? (gestes.length === 1 ? gestes[0] : gestes) : null;
    r.attitudeBoss = { cle: qui.entree, t: tc, phase: 0, marche: 0, duree: ch.duree, danse: gestes.some(g => g.lateral) };
    if (dernier && u > 0.35) {
      if (G.presente !== r) { G.presente = r; G.presBulle = texteDeLaBulle(l); }
      G.presDepuis = u - 0.35;
    }
  };
  return E;
}

/** Les choregraphies qui existent, pour le harnais. */
export const ENTREES = Object.keys(CHOREGRAPHIES);

/** Sa duree, pour le harnais et pour l'affiche. */
export function dureeDeLEntree(cle: string): number {
  return CHOREGRAPHIES[cle] ? CHOREGRAPHIES[cle].duree : 0;
}

/* ---------------------------------------------------------------------------
   CE QU'IL DIT
   --------------------------------------------------------------------------- */

/** Sa replique dans la bulle : dans sa langue (la traduction est dans le bandeau). */
function texteDeLaBulle(l: Lieu): string {
  const N = (globalThis as any).SprinterI18N;
  const en = N && N.index ? N.index() === 1 : false;
  return l.replique.vo || (en ? l.replique.en : l.replique.fr);
}

/** Les fichiers de gestes de son entree : ceux de tous, et les siens (la danse de Kouassi). */
export const sourcesDe = (l: Lieu): string[] => [CLIPS, ...new Set((CHOREGRAPHIES[l.entree]?.plans || []).flatMap(p => p.source || []))];

/**
 * L'entree d'un boss, telle que engine.ts la joue (`avantDepart.entree`) :
 * `jouer` est appele a chaque image tant que `avD.reste` reste positif.
 */
export function entreeDe(l: Lieu): any {
  const ch = CHOREGRAPHIES[l.entree];
  if (!ch) return { depuis: -6.2, coureur: l.boss };       // l'entree d'Aurel, a defaut
  // (`t`, `duree` : ou en est sa choregraphie, negatif pendant le plan du monument — course-3d/entree-boss.ts)
  const E: any = { coureur: l.boss, plan: ch.plan, visee: ch.visee, cle: l.entree, t: -Infinity, duree: ch.duree, coupe: !!ch.coupe,
                   sourceGestes: sourcesDe(l) };
  let bullePosee = false;
  E.jouer = (r: any, avD: any, dt: number) => {
    // LE PLAN D'OUVERTURE SUR LE MONUMENT (`attente`, posee par lancerLEtape) : le boss
    // attend hors du cadre que la camera revienne a la piste, puis sa choregraphie part de 0.
    // Le plan part quand le monument est charge (`plan0`, course-3d/camera.ts) ; s'il n'est pas
    // la au bout de six secondes (reseau lent, rendu 2D sans camera de plan), le boss entre sans lui.
    if (E.attente && E.plan0 === undefined && (avD.t || 0) > 6) E.plan0 = -E.attente;
    const t = E.attente ? (avD.t || 0) - (E.plan0 === undefined ? Infinity : E.plan0) - E.attente : (avD.t || 0);
    E.t = t;
    if (t < 0 || !isFinite(t)) { r.d = -40; r.v = 0; r.geste3D = null; r.attitudeBoss = null; avD.reste = 99; return; }
    ch.jouer(r, t, dt);
    // AU 200 ET AU 400 M, LE DETOUR PASSE DE L'AUTRE COTE (24/12) : le depart y est en escalier, et le coureur du couloir
    // interieur attend quatre metres derriere la ligne du boss — juste sur le chemin qui longe ses blocs (`ecartDuChemin`).
    // Il lui passait au travers. Cote exterieur, le voisin est devant : la place est vide.
    if (r.demi && SprinterApp.G.track && SprinterApp.G.track.curved) { r.demi = -r.demi; r.cap = -(r.cap || 0); }
    r.v = 0;
    // LES CLIPS MIXAMO, par-dessus la posture (course-3d/gestes.ts, corps.ts poserLeCorps)
    const gestes: Geste[] = [];
    let phase = 0, marche = 0;
    const pas = ch.demarche;
    if (pas && t < pas.fin) {
      // La première image visible peut arriver tard. On prend le vrai départ de la
      // chorégraphie plutôt que la position hors champ ou le delta de la première image.
      if (E.depart === undefined) {
        const debut = { d: 0 };
        ch.jouer(debut, 0, 0);
        E.depart = debut.d;
      }
      const m: Pas = DEMARCHES[pas.nom];
      const tours = (r.d - E.depart) / (m.avance * m.duree);
      phase = 2 * Math.PI * tours * (m.cycles ?? 1);
      marche = doux(t / 0.23) * doux((pas.fin - t) / 0.32);
      // Quand ils dansent, le clip accompagne les appuis et cède le haut du corps
      // à la chorégraphie. Chez Chidi les coups de genou reprennent aussi les jambes.
      const danse = pas.danse == null ? 0 : doux((t - pas.danse + 0.08) / 0.36);
      const jambes = l.entree === 'legwork' ? 1 - danse * 0.78 : 1;
      const tc = (tours % 1) * m.duree;
      gestes.push({ source: CLIPS, nom: pas.nom, t: tc, w: marche * jambes, bassin: 1,
        doigts: true, masque: pas.bas || pas.haut || pas.danse != null ? 'bas' : undefined });
      if (pas.haut || pas.danse != null) {
        // Le pas bondissant de Chidi et son port de bras de parade ont le même appui.
        const haut = pas.haut || pas.nom;
        gestes.push({ source: CLIPS, nom: haut, t: (tours % 1) * DEMARCHES[haut].duree,
          w: marche * (1 - danse), doigts: true, masque: 'haut' });
      }
    }
    r.attitudeBoss = { cle: l.entree, t, phase, marche, duree: ch.duree, danse: false };
    const rythme = ch.plans?.find(p => p.temps && t >= p.d);
    if (rythme) {
      // (calee d'un coup pendant son fondu d'entree, puis suivie en douceur, rien ne saute a l'oeil : 5 % de vitesse au
      // plus, 15 % quand le morceau est arrive en retard et qu'on est loin du temps)
      const debut = t - rythme.d < (rythme.f ?? FONDU) && E.cale === undefined;
      const ecart = ecartAuTemps(l.cle, rythme.temps!, t - rythme.d + (E.cale || 0));
      const pas = (Math.abs(ecart || 0) > 0.06 ? 0.15 : 0.05) * dt;
      if (ecart !== null) E.cale = debut ? ecart : (E.cale || 0) + Math.max(-pas, Math.min(pas, ecart));
    }
    if (ch.plans) gestes.push(...suite(ch.plans, t, E.cale));
    // (une danse a deja ses appuis, poses au calcul : course-3d/pieds-au-sol.ts ne les cloue pas une seconde fois)
    r.attitudeBoss.danse = gestes.some(g => g.lateral);
    r.geste3D = gestes.length ? (gestes.length === 1 ? gestes[0] : gestes) : null;
    // SA BULLE, le temps de sa replique : le moteur la dessine au-dessus de
    // celui qu'on presente (drawBulle, sprinter-app.js), et la retire au coup
    // de pistolet (finirLesSaluts).
    const G = SprinterApp.G;
    const parle = t >= ch.bulle[0] && t < ch.bulle[1];
    if (parle && !bullePosee) { G.presente = r; G.presBulle = texteDeLaBulle(l); bullePosee = true; }
    // La bulle s'ouvre en fondu sur `presDepuis`, que seule la presentation du
    // championnat fait avancer (pousserLePlan) : sans ceci, elle restait
    // posee mais transparente — vu sur le canevas le 06/10.
    if (parle) G.presDepuis = t - ch.bulle[0];
    if (!parle && bullePosee && G.presente === r) { G.presente = null; G.presBulle = null; bullePosee = false; }
    avD.reste = 99;
    if (t >= ch.duree) {
      // IL REND LA MAIN : debout a la ligne, au repos, dans l'axe de son couloir ;
      // le decompte part et il s'installe dans ses blocs avec les autres.
      r.posture = null; r.marche = 0; r.pointe = 0; r.geste3D = null; r.attitudeBoss = null;
      r.d = 0; r.demi = 0; r.cap = 0;
      if (G.presente === r) { G.presente = null; G.presBulle = null; }
      avD.reste = 0;
    }
  };
  return E;
}
