// LA DANSE APRES LA COURSE, A LA DEMANDE (l'auteur, 3/12/2026 soir : « les danses doivent pouvoir etre lancees apres
// la course par le joueur comme dans Fortnite. Lorsqu'elle est lancee, la camera en gros plan, de facon a creer une
// scene rage bait : les joueurs qui ont perdu se trouvent en arriere-plan, regardent le gagnant et peuvent aussi
// lancer une danse »). Avant, seul le vainqueur dansait, et seulement s'il possedait une danse : rien sinon.
//
// - La ligne passee (gagnant ou perdant), la course attend quelques secondes (engine.ts) : le bouton « Danser » de
//   RaceHUD.tsx ouvre la roue des danses ; son choix arrive ici par `G.danseDemandee`.
// - Le danseur s'arrete et joue un clip UE5 de modeles/danses/meshy-danses.glb sur son vrai corps (course-3d/gestes.ts).
// - Les autres arrives deviennent des spectateurs : ils s'arretent derriere lui (Runner.apresLigne, `regardeDanse`),
//   se tournent vers lui, et certains repondent par une danse de provocation.
// - La camera (camera.ts) passe en gros plan devant le danseur, les spectateurs dans son dos.
// Les danses s'achetent (achats.ts, 0,99 € la danse) ; ?danse=Nom en ouvre une sur le serveur de dev et le canal de test.
// En direct (salon, relais, championnat), rien : les autres joueurs ne la verraient pas sans message reseau.
import { Q } from './reglages';
import { sourceDe, dureeDuGeste } from './gestes';
import { corps, HAUTEUR_REF } from './corps';
import { reglagesDuClip } from './plans-danse';
import { EST_TEST } from '../canal';
import { ouCourt, capIci, virageApres } from './repere';

export const DANSES = 'modeles/danses/meshy-danses.glb';
/** Les reponses des perdants : la provocation, la frime, la moquerie (clips du meme fichier). */
const REPONSES = ['Not_Your_Mom', 'Show_Both_Arm_Muscles', 'Hip_Hop_Dance', 'Boom_Dance', 'Breakdance_1990', 'All_Night_Dance'];
/** La part des spectateurs « revanche » qui finissent par repondre d'une danse. */
const PART_QUI_REPOND = 0.4;
// LES PERDANTS NE RESTENT PAS PLANTES (l'auteur, 3/12 : « fais-les bouger avec des attitudes de defaite, de revanche,
// ou enerves ») : chacun tire une humeur et enchaine les gestes de cette humeur, tourne vers le danseur. Les clips sont
// ceux du heros (bibliotheque Tripo, squelette UE5), deja joues sur les corps premium par les sauts (gestes-saut.ts).
export const GESTES = 'modeles/mascotte/anime/heros-gestes.glb#lisse';   // (lisses : gestes.ts, lisserClip)
const HUMEURS: Record<string, string[]> = {
  defaite: ['defaite', 'epaules', 'boude'],
  revanche: ['provoc', 'bras_croises', 'moquerie'],
  enerve: ['fache', 'rageur', 'rage_muette', 'frustre'],
};
const NOMS_HUMEURS = Object.keys(HUMEURS);
/** Le fondu d'un geste au suivant (s). */
const FONDU = 0.6;
const doux = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
// L'HORLOGE DE LA SCENE (4/12, « les adversaires gardent une attitude, pas de changements, pendant la danse ») :
// G.elapsed s'arrete a la ligne — le premier geste de chaque spectateur ne finissait jamais. Les gestes suivent
// donc l'horloge du navigateur.
const horloge = () => performance.now() / 1000;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** La danse imposee par l'adresse (?danse=Nom), sur le serveur de dev et le canal de test seulement. */
export function danseForcee(): string {
  return ((import.meta as any).env?.DEV || EST_TEST ? Q.get('danse') : null) || '';
}

/** Le joueur peut-il lancer une danse maintenant ? La ligne passee, sur une course plate jouee, avec son corps 3D. */
function peutDanser(G: any, r: any): boolean {
  if (!r.finished || r.danseFete) return false;
  if (G.rejeu || G.spectateur || G.liveOn || G.champDirect || G.sautEnCours) return false;
  if (G.obstacles && (G.obstacles.saut3D || G.obstacles.haies3D)) return false;
  // LE 60 M EN SALLE (8/12, l'auteur : « les danses doivent etre dispo dans Jumper et en salle ») : le tapis a sa propre
  // fin — le choc, puis le retour en trottinant (Runner.apresLigne). La danse s'ouvre une fois le tapis touche et
  // repousse ; lancee pendant le retour, elle ne commence qu'a l'arret, de retour sur les couloirs.
  if (auTapis(r) && !(r.auTapisT >= 0.35)) return false;
  return !!corps.get(r) && !!r.squelette && sourceDe(DANSES) != null;
}

/** Le 60 m en salle, qui finit contre le tapis (Runner.apresLigne). */
const auTapis = (r: any) => r.tapis != null && r.total === 60;

/** Lance une danse sur un coureur : il freine jusqu'a l'arret, puis danse (Runner.apresLigne compte `danseT`). */
function lancer(r: any, nom: string): boolean {
  const duree = dureeDuGeste(DANSES, nom);
  if (!(duree > 0)) return false;
  // LA DANSE COURTE BOUCLE (4/12) : Toumouler dure 3,3 s — les perdants avaient a peine le temps d'arriver et de faire
  // un geste. Elle repasse jusqu'a durer au moins 6,5 s ; `danseFin` est la fin de la scene (engine.ts l'attend).
  r.danseQuittee = false;   // (le bouton « Passer » : la course ou l'essai finit tout de suite, RaceHUD.tsx)
  r.danseFete = nom; r.danseDuree = duree; r.danseT = 0; r.danseFin = duree * Math.max(1, Math.ceil(6.5 / duree));
  const ph = phasesDe(nom, duree);
  if (ph) r.danseFin = ph.total;
  return true;
}

// LA DANSE EN QUATRE TEMPS (4/12, l'auteur : « chaque pack de danse DOIT etre structure comme une vraie choregraphie » :
// intro 1-1,5 s, choregraphie principale de 4 a 8 temps bouclable, signature/climax 2 s, pose finale et sortie en fondu
// de 0,2 s). Les bornes sont des instants du clip (s) ; la boucle repasse autant qu'il faut pour que la scene dure au
// moins SCENE_MIN, chaque raccord (fin de boucle -> debut, boucle -> climax...) est un fondu de 0,2 s. Une danse sans
// phases joue comme avant (le clip en boucle). Les phases des danses Meshy du pilote seront posees ici.
// (11/12, l'auteur sur Cant sleep : « repeter les derniers mouvements en boucle un peu plus longtemps » — une danse
// peut finir sur sa boucle, sans climax ni fin, et fixer le nombre de tours de boucle au lieu du minimum SCENE_MIN.)
export type Phases = { intro: [number, number]; boucle: [number, number]; climax?: [number, number]; fin?: [number, number]; tours?: number };
// (4/12, mesurees sur meshy-danses.glb : boucle = deux poses distantes de 0,12 rad pour Aie, 0,36 pour Not_Your_Mom ;
// climax et fin suivent la boucle sans saut. Ces deux clips durent deja plus que SCENE_MIN : la boucle n'y est jouee
// qu'une fois et la danse garde son ordre ; le seul apport est la pose finale tenue une seconde (le « victory freeze »
// du cahier), la scene s'arretant sinon sur la derniere image du clip. Toumouler et Barbie, trop courtes pour quatre
// temps tires d'un seul clip, restent comme avant.)
export const PHASES_DANSES: Record<string, Phases> = {
  Aie: { intro: [0, 1.1], boucle: [1.1, 3.1], climax: [3.1, 5.1], fin: [5.1, 7.96] },
  Not_Your_Mom: { intro: [0, 1.57], boucle: [1.57, 3.97], climax: [3.97, 5.97], fin: [5.97, 6.99] },
  // (13/12, l'auteur : « joue en boucle le dernier mouvement a la fin pour gagner en fluidite et en mouvement continu » :
  // la video entiere, puis l'accroupi — le genou qui bat, la main qui monte et redescend — en aller-retour ; boucle posee
  // par tools/assets/danse-video/exporter.py, sa derniere image est sa premiere)
  Cant_sleep: { intro: [0, 157 / 30], boucle: [157 / 30, 207 / 30], tours: 4 },
  // (la celebration du vainqueur d'un meeting, plus bas : les bras en V, le salut a la tribune, et elle reprend)
  Victory_Cheer: { intro: [0, 5.8], boucle: [0, 5.8], tours: 1 },
};
/** La taille debout du danseur, en metres de la piste (c'est l'unite des plans). */
export function tailleDuDanseur(r: any): number {
  const c = corps.get(r); if (!c) return 1.7;
  const e = c.m.racine.matrix.elements;
  return Math.hypot(e[0], e[1], e[2]) / (c.echelle || 1) * HAUTEUR_REF;
}
const SCENE_MIN = 6.5, RACCORD = 0.2;
type Segment = { de: number; a: number; debut: number };
function phasesDe(nom: string, duree: number): { segments: Segment[]; total: number; sansFin: boolean } | null {
  const ph = ((window as any).__phasesDanse?.[nom] as Phases | undefined) || PHASES_DANSES[nom];   // (essai a la console)
  if (!ph) return null;
  const ok = (x: [number, number]) => x[0] >= 0 && x[1] > x[0] && x[1] <= duree + 1e-3;
  const suite = [ph.climax, ph.fin].filter((x): x is [number, number] => !!x);
  if (![ph.intro, ph.boucle, ...suite].every(ok)) { console.warn('danse ' + nom + ' : phases hors du clip'); return null; }
  const d = (x: [number, number]) => x[1] - x[0];
  const n = ph.tours ?? Math.max(1, Math.ceil((SCENE_MIN - d(ph.intro) - suite.reduce((s, x) => s + d(x), 0)) / d(ph.boucle)));
  const segments: Segment[] = [];
  let t = 0;
  const pousser = (x: [number, number]) => { segments.push({ de: x[0], a: x[1], debut: t }); t += d(x); };
  pousser(ph.intro); for (let i = 0; i < n; i++) pousser(ph.boucle); suite.forEach(pousser);
  // (une seconde de pose finale tenue ; une danse qui finit sur sa boucle ne se fige pas : elle continue, instantsDeDanse)
  return { segments, total: suite.length ? t + 1.0 : t, sansFin: !suite.length };
}
/** Le ou les instants du clip a jouer : le segment en cours, et le precedent pendant le raccord (poids de l'ancien). */
export function instantsDeDanse(r: any): { t: number; ancien?: { t: number; w: number } } {
  const ph = r.danseFete ? phasesDe(r.danseFete, r.danseDuree || 0) : null;
  if (!ph) return { t: tempsDeDanse(r) };
  const seg = ph.segments, der = seg[seg.length - 1], tour = der.a - der.de;
  let T = Math.max(0, r.danseT || 0);
  if (ph.sansFin && T > ph.total) T = der.debut + (T - ph.total) % tour;   // (la boucle repasse tant que la scene dure)
  let i = seg.length - 1; while (i > 0 && seg[i].debut > T) i--;
  const s = seg[i], dans = T - s.debut, t = Math.min(s.a, s.de + dans);
  if (i > 0 && dans < RACCORD) {
    const p = seg[i - 1];
    // l'ancien segment continue un instant au-dela de sa borne (dans le clip), en s'effacant
    return { t, ancien: { t: Math.min(r.danseDuree - 1e-3, p.a + dans), w: 1 - dans / RACCORD } };
  }
  return { t };
}

/** L'instant du clip de danse : la boucle tant que la scene dure, puis la derniere pose. */
export function tempsDeDanse(r: any): number {
  const d = r.danseDuree || 0, fin = r.danseFin || d;
  return r.danseT >= fin ? d : r.danseT % d;
}

// LA DANSE AU SAUTOIR (Jumper, 8/12, l'auteur : « les danses doivent etre dispo dans Jumper » — c'est le sauteur qui
// danse, pas la mascotte). Le moteur du saut dit quand elle s'ouvre (`saut3D.danse()` : longueur-course.js, sorti du
// sable apres un essai valable ; hauteur-course.js, assis sur le tapis apres une barre franchie — il se releve, se
// tourne vers la camera et danse debout sur le tapis, `danseSol`) ; la roue est la meme que sur la piste (RaceHUD.tsx,
// montee par l'ecran du concours). Pas de spectateurs : les adversaires attendent leur tour pres de la marque.
export function danseAuSautoir(G: any, r: any, ouverte: boolean): void {
  sourceDe(DANSES);
  G.danseOuverte = ouverte && !r.danseFete && !G.rejeu && !!corps.get(r) && !!r.squelette && sourceDe(DANSES) != null;
  if (!ouverte && !r.danseFete) { G.danseDemandee = null; return; }
  const voulue = G.danseDemandee;
  if (voulue && G.danseOuverte) {
    G.danseDemandee = null; G.danseChoix = false;   // (un clip introuvable ne laisse pas l'essai attendre pour rien)
    if (lancer(r, voulue)) G.sceneDanse = { danseur: r, debut: G.elapsed, face: 1 };
  }
}

/** Le geste du danseur a cet instant : fondu d'entree d'une demi-seconde, les temps de la danse, la pose finale. */
export function gesteDeDanse(r: any): any {
  if (!r.danseFete || !(r.danseT > 0)) return null;
  const doigts = corps.get(r)?.meshy ? true : 'repos' as const, entree = doux(r.danseT / 0.5), it = instantsDeDanse(r);
  const geste = { source: DANSES, nom: r.danseFete, t: it.t, w: entree, bassin: 1, doigts, ...reglagesDuClip(r.danseFete) };
  return it.ancien ? [{ ...geste, t: it.ancien.t }, { ...geste, w: entree * doux(1 - it.ancien.w) }] : geste;
}

/** Le cap qui tourne un coureur vers un point du monde, en ecart par rapport a la piste (comme `r.cap`). */
function capVers(T: any, r: any, cible: any): number {
  const p = ouCourt(T, r), q = ouCourt(T, cible);
  const base = capIci(T.heading(r.d, r.lane)) - virageApres(T, r.lane, r.d) + (r.retour ? Math.PI : 0);
  return angle(Math.atan2(q[1] - p[1], q[0] - p[0]) - base);
}

// LE VAINQUEUR CELEBRE SUR LA PISTE (meeting, l'auteur, 25/12/2026 : « pas de podium, celebration direct sur la piste ») :
// la finale tranchee par la salle, champ-direct.ts pose `G.sceneVictoire = { danseur }` — moi, un autre joueur ou un
// adversaire invente. Il s'arrete, leve les bras et salue ; les autres le regardent ; la camera passe devant lui
// (camera.ts). La meme chose sur les telephones de tous ceux qui sont dans la salle, haies comprises.
const CELEBRATION = 'Victory_Cheer';
/** Les clips de la celebration viennent des la presentation de la finale (`G.victoirePrevue`). */
export function prechargerLaVictoire(): void { sourceDe(DANSES); sourceDe(GESTES); }

function poserVictoire(G: any, r: any, T: any, vainqueur: any): void {
  prechargerLaVictoire();
  G.danseOuverte = false;
  if (r !== vainqueur) { if (!regarder(G, r, T, vainqueur, false)) r.geste3D = null; return; }
  if (!r.danseFete && r.finished && corps.get(r) && r.squelette && lancer(r, CELEBRATION)) {
    // il se tourne vers ceux qui sont devant lui, s'ils sont les plus nombreux ; au 60 m en salle, il revient du tapis de face
    const autres = (G.runners || []).filter((o: any) => o !== r && o.finished), salle = auTapis(r);
    const devant = autres.filter((o: any) => o.d > r.d + 1).length;
    G.sceneVictoire.face = salle || (autres.length && devant > autres.length / 2) ? -1 : 1;
    r.capDanse = salle ? null : G.sceneVictoire.face < 0 ? Math.PI : 0;
  }
  if (r.capDanse != null) r.cap = r.capDanse * doux((r.danseT || 0) / 0.6);
  if (r.danseFete && r.danseT > 0) r.geste3D = gesteDeDanse(r);
}

/** A chaque image, pour chaque coureur d'une course plate : la danse du joueur, les spectateurs, les reponses. */
export function poserDanse(G: any, r: any, T: any): void {
  if (G.sceneVictoire) { poserVictoire(G, r, T, G.sceneVictoire.danseur); return; }
  if (r === G.player) {
    sourceDe(DANSES); sourceDe(GESTES);                          // (le premier appel lance le chargement, des le depart)
    // (avant la ligne : une nouvelle course, rien ne reste de la scene d'avant)
    if (!r.finished) { G.sceneDanse = null; G.danseDemandee = null; G.danseChoix = false; r.capDanse = null; }
    G.danseOuverte = peutDanser(G, r);
    const voulue = G.danseDemandee;
    // (la demande est consommee meme si le clip est introuvable : la course ne l'attend pas pour rien, engine.ts)
    const lancee = !!voulue && G.danseOuverte && lancer(r, voulue);
    if (voulue && G.danseOuverte) { G.danseDemandee = null; G.danseChoix = false; }
    if (lancee) {
      // LA SCENE : les arrives regardent le danseur. S'ils sont tous devant lui (il a perdu), il se retourne vers eux,
      // et la camera passe de l'autre cote (camera.ts lit `face`).
      const autres = (G.runners || []).filter((o: any) => o !== r && o.finished);
      const devant = autres.filter((o: any) => o.d > r.d + 1).length;
      // (au 60 m en salle, il revient du tapis face a la piste, et y danse : la camera se met cote piste, le tapis
      // dans son dos ; son cap reste celui du retour, que pose Runner.apresLigne)
      const salle = auTapis(r);
      G.sceneDanse = { danseur: r, debut: G.elapsed, face: salle || (autres.length && devant > autres.length / 2) ? -1 : 1 };
      r.capDanse = salle ? null : G.sceneDanse.face < 0 ? Math.PI : 0;
    }
  } else if (regarder(G, r, T, G.sceneDanse && G.sceneDanse.danseur, true)) return;
  // le danseur (joueur ou spectateur) : fondu d'entree d'une demi-seconde, puis le clip une fois ; la derniere pose tient
  if (r.capDanse != null && r === G.player) r.cap = r.capDanse * doux((r.danseT || 0) / 0.6);
  if (!r.danseFete || !(r.danseT > 0)) return;
  // (un raccord entre deux temps de la danse : l'ancien segment en dessous, le nouveau qui monte par-dessus)
  r.geste3D = gesteDeDanse(r);
  // (sur un corps Meshy, ses clips sont les siens : les doigts suivent le clip — 4/12)
  // (doigts 'repos' — les 40 os de doigts des clips Meshy tordaient les mains de nos corps, l'auteur 3/12 : « les doigts ont
  // pas de sens » ; les poings du jeu, eux, faisaient des moignons : la main reste ouverte, au repos)
}

/** Un spectateur de la scene : il s'arrete, se tourne vers le danseur et joue son humeur. Vrai s'il est a l'arret (sa pose est faite). */
function regarder(G: any, r: any, T: any, danseur: any, repliques: boolean): boolean {
  if (danseur && r.finished && r.regardeDanse !== danseur) {
    r.regardeDanse = danseur;
    r.humeur = NOMS_HUMEURS[Math.floor(Math.random() * NOMS_HUMEURS.length)];
    r.repond = repliques && r.humeur === 'revanche' && !!corps.get(r) && !!r.squelette && Math.random() < PART_QUI_REPOND;
    r.reponseA = null; r.gesteNom = null; r.gesteAncien = null; r.nbGestes = 0;
  }
  if (r.regardeDanse) {
    // il se tourne vers le danseur en ralentissant (de dos, il ne regardait rien)
    const w = doux(1 - (r.v || 0) / 2.5);
    r.cap = capVers(T, r, r.regardeDanse) * w;
    // la revanche finit parfois en danse, apres un ou deux gestes (la danse du joueur dure environ sept secondes)
    if (r.repond && !r.danseFete && (r.v || 0) < 0.05) {
      if (r.reponseA == null) r.reponseA = horloge() + 2.5 + Math.random() * 2;
      else if (horloge() >= r.reponseA && lancer(r, REPONSES[Math.floor(Math.random() * REPONSES.length)])) r.gesteNom = null;
    }
    // L'HUMEUR, A L'ARRET (4/12, l'auteur : « pas fluide, mouvements hasardeux et saccades, ils ont l'air demembres ou
    // fous ») : avant, chaque geste etait coupe a 2,6 s (ils durent 3,5 a 8,5 s), retombait sur la pose du jeu, et
    // l'humeur changeait au hasard — et cinq clips tordaient le corps premium (sanglot, ecrase, pointe, toise, montre :
    // le bras traversait le torse). Maintenant : clips lisses (#lisse), joues en entier (6 s au plus), enchaines en
    // fondu de 0,6 s sans repasser par la pose du jeu, une seule humeur — qui change au plus une fois — et rien tant
    // qu'il marche (les jambes du clip glissaient sur la piste).
    if (!r.danseFete && (r.v || 0) >= 1.2 && r.gesteNom) { r.gesteNom = null; r.gesteAncien = null; r.geste3D = null; }
    if (!r.danseFete && (r.v || 0) < 1.2) {
      const maintenant = horloge();
      const fini = r.gesteNom && maintenant - r.gesteDebut >= r.gesteDuree - FONDU;
      if ((!r.gesteNom && (r.v || 0) < 0.3) || fini) {
        r.nbGestes = (r.nbGestes || 0) + 1;
        if (r.nbGestes === 2 && Math.random() < 0.5) {
          const autres = NOMS_HUMEURS.filter((h) => h !== r.humeur);
          r.humeur = autres[Math.floor(Math.random() * autres.length)];
        }
        const liste = HUMEURS[r.humeur] || HUMEURS.defaite;
        let nom = liste[Math.floor(Math.random() * liste.length)];
        if (nom === r.gestePrec && liste.length > 1) nom = liste[(liste.indexOf(nom) + 1) % liste.length];
        const d = dureeDuGeste(GESTES, nom);
        if (d > 0) {
          r.gesteAncien = r.gesteNom ? { nom: r.gesteNom, debut: r.gesteDebut, duree: r.gesteDuree } : null;
          r.gesteNom = nom; r.gestePrec = nom; r.gesteDebut = maintenant; r.gesteDuree = Math.min(d, 6);
        }
      }
      if (r.gesteNom) {
        const tc = maintenant - r.gesteDebut, x = doux(tc / FONDU), a = r.gesteAncien;
        const nouveau = { source: GESTES, nom: r.gesteNom, t: tc, w: x, bassin: 1, doigts: 'repos' as const };
        if (a && x < 1) r.geste3D = [{ source: GESTES, nom: a.nom, t: Math.min(maintenant - a.debut, a.duree), w: 1, bassin: 1, doigts: 'repos' as const }, nouveau];
        else { r.gesteAncien = null; r.geste3D = nouveau; }
      }
      return true;
    }
  }
  return false;
}
