// LA COURSE EN VRAIE 3D — les plans de camera, le survol et le soleil qui suit la camera (decoupe de course-3d.ts, 11/11/2026).

import * as THREE from 'three';
import { OCCULTANTS } from '../amsalem-3d';
import { creuserTapis, zSol, auBordDeLaPiste, SURVOL_SALLE, OEIL_COURSIVE } from '../salle-3d';
import { Q, DOS, RECUL, COTE, HAUT, P_DEBUT, P_FIN, P_ARRIERE, P_LOIN, LANE_W, P_HAUT, SURVOL, R_CORDE } from './reglages';
import { camera, _a, _b, renderer, champBase, soleil } from './scene';
import { ouCourt, ouMontre, capIci, virageApres, ici, sx, salleActive } from './repere';
import { NOM_DEBUT, nomLong } from './couloir-nom';
import { presente, presenteDepuis, finCam, presenteOu, finVise, salleSEteint } from './salle-noire';
import { profilBas, finaleVue, toitsStade, cameraSalle, blocsSalle, amsalemActif } from './stade';
import { nCouloirs } from '../course-3d';
import { suiviDuRelais } from './relais';
import { monumentDuStade } from '../legende-3d';
import { EST_TEST } from '../canal';
import { tailleDuDanseur, instantsDeDanse } from './danse-victoire';
import { corps } from './corps';
import { planDeDanse, etroitesse, champDuPlan } from './plans-danse';
import { couperLeHalo } from './rendu-final';
import { planDuStarter } from './starter';
import { planDuBoss } from './entree-boss';
import { cameraDuSpectacle } from './spectacle-3d';
import { largeurDuPlan, centreDuPlan } from './planche-3d';

// le champ du plan sur le starter (course-3d/starter.ts) ; 0 hors de ce plan
let champStarter = 0, champOuverture = 0;

// AU CHAMPIONNAT, UN SEUL PLAN (l'auteur, 14/12 : « on va garder le plan ou les athletes sont de dos et la camera vient
// de profil progressivement. On va garder que celle-ci ») : ni la vue par les yeux du coureur, ni les plans du
// spectateur, ni le tirage entre 3D, 2D, rail, bord et tribune. En direct, pour le spectateur et au rejeu. Sur le canal
// de test d'abord ; les autres plans restent la pour ?plan=... (pov, spectacle, 2d, rail, bord, tribune).
const courseDeChampionnat = (G: any) => EST_TEST && !!(G && (G.champDirect || G.rejeu));
// (le pas de cote du vainqueur filme : l'ecart entre son bassin et son point sur la piste, adouci)
const _pas = new THREE.Vector3();
let pasX = 0, pasY = 0, pasDe: any = null;
/** Le vainqueur d'un meeting qui celebre, a l'arret sur la piste (danse-victoire.ts) ; null tant qu'il court encore. */
const vainqueurFilme = (G: any) => { const v = G.sceneVictoire?.danseur; return v && v.danseT > 0 && G.runners.includes(v) ? v : null; };
/** De combien la camera se rapproche a l'arrivee d'une course de championnat (un cinquieme ; a 0,28, sur un telephone
 *  droit, un couloir proche d'elle sortait de l'image). */
const ARRIVEE_PRES = 0.2;

// LA VUE DU COUREUR (l'auteur, 8/12 : « les joueurs voient en POV, premiere personne [...] ils voient quand on les
// depasse, ils voient quand ils sont devant, ils voient personne. Vraiment sensation course »). Retiree du championnat le
// 14/12 (ci-dessus). Elle ne vit que dans la version de test, avec ?plan=pov (l'auteur, 14/12 au soir : « garde-la
// uniquement dans test, pas dans le jeu public »). Jamais au spectateur, au rejeu, au relais (la camera y suit le
// temoin), a la nuit du molosse (sa poursuite), ni dans la vue de dos (?cam=dos).
// LE CORPS DU JOUEUR N'EST PAS DESSINE (course-3d.ts) : sinon la camera serait dans sa tete.
// LA TETE NE BALANCE PRESQUE PAS : un oeil qui suit chaque appui donne la nausee en dix metres. C'est la piste qui
// defile, le champ qui s'ouvre avec la vitesse, et un tres leger pas (2 cm) qui disent la course.
const POV_FORCE = Q.get('plan') === 'pov';
export function vuePOV(G: any): boolean {
  if (DOS || !G || !G.player || G.spectateur || G.rejeu) return false;
  if (!POV_FORCE) return false;
  if (typeof G.raceKey === 'string' && G.raceKey.startsWith('nuit-')) return false;
  if (suiviDuRelais(G)) return false;
  // la ligne passee, l'oeil rend la main : la camera glisse vers les plans d'habitude (sinon elle courait jusqu'au mur)
  if (G.player.finished) return false;
  return G.state === 'count' || G.state === 'race' || G.state === 'falseout';
}
let povAvant = false;
/** De combien la vue du coureur est ouverte : 0 dans les blocs, 1 a partir de neuf metres (plus vite, l'oeil reculait autant
 *  que le joueur avancait : la piste s'arretait de defiler un instant). */
const ouverturePOV = (G: any) => {
  const u = G.state === 'race' ? Math.min(1, Math.max(0, ((G.player.d || 0) - 1) / 8)) : 0;
  return u * u * (3 - 2 * u);
};
// VOIR A GAUCHE ET A DROITE (l'auteur, 13/12 : « on ne voit pas les concurrents sur les cotes », puis, d'une premiere
// version qui ne s'ouvrait qu'a leur approche : « l'angle est toujours un peu trop serre »). Un telephone tenu droit ne
// montrait que 22 degres de chaque cote : le voisin de couloir n'entrait dans l'image qu'une fois trois metres devant.
// Sorti des blocs, l'oeil recule donc de deux metres et demi, s'ouvre a 120 degres, et l'image est serree d'un
// cinquieme en largeur (ce qui rend leur carrure a ceux que le bord d'un grand angle elargit) : 45 degres de chaque
// cote. Les deux voisins de gauche et les deux de droite se voient des qu'ils sont a hauteur du joueur. C'est la meme
// vue toute la course : elle ne pompe pas au gre des depassements. Sa ligne au sol (pov-indices.ts) dit ou il en est.
const RECUL_POV = { droit: 2.8, couche: 1.6 }, SERRE = 0.2;
let serre = 0;

// LES PLANS DU SPECTATEUR (l'auteur, 8/12 : « des vues plus dynamiques, qui mettent beaucoup plus en valeur la course »).
// Retires du championnat le 14/12 (un seul plan, ci-dessus) : ?plan=spectacle les impose sur n'importe quelle ligne
// droite pour les essayer. Trois temps, coupes
// franches comme a la television, decides par la distance du premier :
// - le depart : au ras de la piste, cote exterieur, une douzaine de metres devant les blocs — le peloton jaillit vers nous ;
// - le milieu : un travelling lateral qui suit la tete de course, ou un plan de face au teleobjectif, tire au hasard a
//   chaque course (le teleobjectif ecrase la profondeur : les ecarts se jouent dans la largeur) ;
// - l'arrivee, les dix derniers metres : plan fixe, de cote, sur la ligne — une arrivee serree doit se lire.
// Le rejeu garde ses plans : c'est lui qui part en video.
const SPECTACLE_FORCE = Q.get('plan') === 'spectacle';
export function vueSpectacle(G: any, T: any): boolean {
  if (DOS || !G || !T || T.curved) return false;
  if (G.rejeu || vuePOV(G)) return false;
  return SPECTACLE_FORCE;
}
let specCoupe = false, specPlan = '', specVariante: 'rail' | 'face' = 'rail', specPour: unknown = null, champSpec = 40;

// LES PLANS DE CAMERA (« plusieurs plans de camera sur les courses, choisis au hasard » ;
// « garde cette vue aussi », « alterne entre les vues », l'auteur, 23/10) : la camera 3D (a la
// nuit du molosse, sa poursuite) et celle du jeu 2D. Tire a chaque decompte, jamais deux fois
// le meme de suite ; ?plan=3d, ?plan=2d ou ?plan=rail l'impose.
// LES PLANS DES VIDEOS DE JESSE OWENS (17/11, deux videos d'un 60 m de nuit) : au 60 m de la salle seulement,
// `bord` (au bord de la piste, a hauteur d'homme, qui pivote avec eux) et `tribune` (en haut, derriere l'arrivee,
// face a la course). ?plan=bord ou ?plan=tribune les impose.
const PLANS = ['3d', '2d', 'rail', 'bord', 'tribune'] as const;
const PLANS_SALLE: readonly string[] = ['bord', 'tribune'];
export let planCam: typeof PLANS[number] = (['3d', '2d', 'rail'] as const)[Math.floor(Math.random() * 3)], planPour: unknown = null;
// le rail : ou il centre le peloton (metres devant le joueur) et de combien il recule
let railPret = false, railC = 0, railD = 10;
// le champ des plans des videos de Jesse Owens (bord, tribune)
let champFixe = 40;
// l'etirement horizontal de la vue 2D (voir LE PIXEL DU 2D N'EST PAS CARRE)
let etire2D = 1;
// le champ du plan 2D : etroit, pour tenir l'echelle fixe de l'axonometrie
const CHAMP_2D = 28;
// une entree de boss a eu lieu dans ce decompte : pas de survol (voir rendre)
let entreeVue = false;
// le boss etait-il filme a l'image d'avant (entree-boss.ts)
let bossFilme = false;
// L'ENTREE D'UN BOSS (24/12) : son champ a lui (0 : pas d'entree en cours), et l'angle d'ou on le regarde
let champBoss = 0;
let angleBoss: { lui: any; t: number; a: number } | null = null;
/**
 * L'ANGLE D'OU L'ON VOIT LE BOSS SANS PERSONNE DEVANT. Il longe les blocs d'un voisin pour rejoindre sa ligne : de trois
 * quarts, la camera passait au travers de ce voisin. On garde l'angle voulu tant que rien n'est entre elle et lui ;
 * sinon, le plus proche qui laisse 75 cm de part et d'autre du regard (a defaut, celui qui en laisse le plus).
 * f et l : la place d'un coureur devant le boss et a son cote, dans le repere de sa course.
 */
function angleLibre(G: any, T: any, lui: any, c: number[], axe: number, aye: number, ex: number, ey: number, D: number, voulu: number) {
  const genants: number[][] = [];
  for (const r of G.runners || []) {
    if (r === lui) continue;
    const q = ouCourt(T, r), x = q[0] - c[0], y = q[1] - c[1], f = x * axe + y * aye, l = x * ex + y * ey;
    if (f > -0.6 && f < D + 1.6 && Math.abs(l) < D + 1) genants.push([f, l]);
  }
  let mieux = voulu, marge = -1;
  for (let k = 0; k <= 34; k++) {
    // voulu, puis de part et d'autre, de plus en plus loin
    const a = voulu + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.07;
    if (Math.abs(a) > Math.max(0.75, voulu)) continue;
    const ca = Math.cos(a), sa = Math.sin(a);
    let m = 9;
    for (const [f, l] of genants) {
      // jusqu'a un pas derriere la camera : elle avance avec lui, elle y sera l'instant d'apres
      const s = Math.max(0.5, Math.min(D + 0.9, f * ca + l * sa));
      m = Math.min(m, Math.hypot(f - s * ca, l - s * sa));
    }
    if (m >= 0.75) return a;
    if (m > marge + 0.02) { marge = m; mieux = a; }
  }
  return mieux;
}
const camPos = new THREE.Vector3(), camVise = new THREE.Vector3();
const _starterPos = new THREE.Vector3(), _starterVise = new THREE.Vector3();
let retourStarter = false;
const BORD_CADRE = 0.82, _joueur = new THREE.Vector3(), _viseCadre = new THREE.Vector3(), _ndc = new THREE.Vector3();
const _rayon = new THREE.Ray(), _touche = new THREE.Vector3();
let corrCadre = 0;
let camPret = false;
export function lacherLaCamera() { camPret = false; }
let secousse = 0, etatVu = '';
export const soleilDecal = new THREE.Vector3(-10, -18, 30), solCam = new THREE.Vector3(), _solVoulu = new THREE.Vector3();
let solPret = false;
// LE SURVOL d'avant-course (voir rendre) : ou il en est, et ou il plonge
let volLance = false, volT = 0, volPlonge = -1;
const volDepart = new THREE.Vector3(), volVise0 = new THREE.Vector3();
let profilDecal = 0, profilEcart = 0, profilPret = false, profilB = 0;
const _c3 = new THREE.Vector3(), _d3 = new THREE.Vector3();

let finActive = false, champNom = 0;
// LES PLANS DU SAUT (longueur, triple) : le plan courant, une coupe a faire, et leur champ
let planSaut = '', coupeSaut = false, champSaut = 0;
// LA CAMERA DU SAUT EN SUIVI CONTINU (09/12, l'auteur : « la version 2D est largement meilleure… le jeu de camera,
// la fluidite ») : par defaut, la longueur et le triple suivent le cadre de la 2D (saut3D.cadre). Les trois plans
// coupes du 2/12 restent derriere ?plans=1.
const PLANS_SAUT = Q.get('plans') === '1';
/** Le zoom de la 2D sur sa marque (SENSATIONS.camera.repos.zoom) : la distance de reference de la camera. */
const ZOOM_REF = 2.55;
let creuxVu = false;   // (le tapis du 60 m, creuserTapis)
/** La camera de l'image : ou elle se tient, ce qu'elle vise, le soleil qui la suit. Rend le coureur suivi. */
export function cadrer(G: any, T: any, dt: number, nuitDuMolosse: boolean) {
  let sautSuivi = false;
  // LA CAMERA, derriere le joueur dans l'axe de son couloir, un peu en hauteur
  // (en meute, un mordu regarde la poursuite : la camera suit sa proie, `G.suivi`, comme le 2D)
  // AU RELAIS, LA CAMERA SUIT LE TEMOIN quand le joueur ne l'a pas (relais.ts, comme le 2D)
  const pl = (G.spectateur && G.suivi ? G.suivi : null) || suiviDuRelais(G) || G.player;
  // un plan par course : la piste est neuve a chaque depart (le moteur 3D ne voit pas les ecrans d'entre deux)
  if ((G.state === 'count' || G.state === 'race') && planPour !== G.track) {
    planPour = G.track;
    const force = Q.get('plan') as any;
    // la ruelle du molosse est bordee de murs : pas de rail. ET LE RAIL VEUT UN ECRAN LARGE (« garde ce
    // plan pour le smartphone en paysage, la tablette ou le pc portable », l'auteur, 24/10) : un
    // telephone tenu droit ne le tire plus (?plan=rail l'impose encore)
    const large = camera.aspect >= 1 || Math.min(innerWidth, innerHeight) >= 600;
    const droite60 = salleActive && !T.curved;
    // Le plan au ras du bord masque l'arrivée : il ne participe qu'à un tirage sur cinq.
    const bordEligible = droite60 && Math.random() < 0.2;
    const autres = PLANS.filter(k => (k !== 'bord' || bordEligible) && k !== planCam && !(k === 'rail' && (nuitDuMolosse || !large)) && (droite60 || !PLANS_SALLE.includes(k)));
    planCam = PLANS.includes(force) && (droite60 || !PLANS_SALLE.includes(force)) ? force : autres[Math.floor(Math.random() * autres.length)];
  }
  // LE SAUT SE REGARDE DE PROFIL (sautoir.ts) : jamais le plan 2D ni le rail tires au hasard
  const sautoir3D = G.obstacles && G.obstacles.saut3D, saut3D = sautoir3D && sautoir3D.etat();
  if (saut3D || (courseDeChampionnat(G) && !Q.get('plan'))) planCam = '3d';   // (de dos, puis de profil : voir plus haut)
  if (!saut3D || saut3D.epreuve === 'hauteur') planSaut = '';
  const plan2D = !DOS && planCam === '2d', rail = !DOS && planCam === 'rail' && !nuitDuMolosse;
  const fixe = !DOS && salleActive && !T.curved && PLANS_SALLE.includes(planCam) ? planCam : null;
  if (pl) {
    const p = ouMontre(T, pl);
    // Centree sur le couloir du joueur, decalee vers la corde (couloir 1), la tribune en face :
    // il est au milieu de l'image, ses voisins des deux cotes. Dans un virage, elle tourne
    // avec lui. Y retourne : voir `monde`.
    const h = capIci(T.heading(pl.d, pl.lane)) - virageApres(T, pl.lane, pl.d);
    const ax = Math.cos(h), ay = Math.sin(h), ix = Math.sin(h), iy = -Math.cos(h);   // devant, vers la corde
    const voulu = _a.set(p[0] - RECUL * ax + COTE * ix, -(p[1] - RECUL * ay + COTE * iy), HAUT);
    // le point vise prolonge la droite camera -> joueur : il reste au centre de l'image
    const loin = DOS ? 14 : 7, kc = COTE * loin / RECUL;
    const vise = _b.set(p[0] + loin * ax - kc * ix, -(p[1] + loin * ay - kc * iy), DOS ? 0.9 : 0.6);
    // LE PROFIL (l'auteur, 22/10 : « le depart part comme actuellement et au fur et a
    // mesure de la course passe en vue de profil pour qu'on voie l'ecart entre les
    // joueurs »). Le depart garde notre camera ; de 8 a 92 % de la course (« trop
    // rapide » sur 6-31 %, puis « se bloque trop tot » a 60 % — l'auteur, 22/10), elle
    // glisse cote pelouse, face aux couloirs, la tribune derriere eux — le plan de la
    // camera sur rail des retransmissions. Elle cadre ses voisins, sept metres devant
    // et derriere lui au plus — au-dela, en portrait, les coureurs deviendraient des
    // points : l'ecart au premier, lui, reste ecrit dans le bandeau.
    const total = T.total || 100;
    // SUR UN TOUR (200, 400 m), LE PROFIL SUIT LA PISTE : entier dans les lignes droites,
    // a moitie dans les virages — de profil, un virage sort du cadre —, et la camera
    // pivote doucement de l'un a l'autre (« sur les lignes droites, pas assez de profil »,
    // l'auteur, 22/10). Le 100 m garde sa lente glissade.
    let cible: number;
    if (T.curved) {
      const v = Math.min(1, Math.max(0, (pl.d - 0.03 * total) / (0.08 * total)));
      cible = v * v * (3 - 2 * v) * (T.lean(pl.d, pl.lane, 1) ? 0.5 : 1);
    } else {
      const u = Math.min(1, Math.max(0, (pl.d - P_DEBUT * total) / ((P_FIN - P_DEBUT) * total)));
      cible = u * u * (3 - 2 * u);
    }
    if (pl.d < 0.5 || !T.curved) profilB = cible;
    else profilB += (cible - profilB) * Math.min(1, (dt || 0.016) * 0.7);
    const b = profilB;
    if (b <= 0) profilPret = false;
    if (b > 0 && !DOS && !plan2D && !rail && !fixe && !nuitDuMolosse) {
      let dMin = pl.d, dMax = pl.d;
      for (const r of G.runners) if (r && r.look && !r.retour) { dMin = Math.min(dMin, r.d); dMax = Math.max(dMax, r.d); }
      // L'ARRIVEE DE PLUS PRES (l'auteur, 14/12 : « ajoute le rapprochement » — sur un telephone, une arrivee serree se
      // lisait mal). Au championnat, en ligne droite, quand le premier aborde les treize derniers metres, la camera se
      // rapproche et descend d'autant (le meme angle, de plus pres) ; a cinq metres de la ligne, elle y est. Le coureur
      // ne s'en approche que s'il est dans la lutte : a plus de deux metres du premier elle s'en garde de moins en moins,
      // et a cinq plus du tout — de pres, le vainqueur sortait de son image. Le spectateur est porte sur la tete de course.
      let pres = 0;
      if (courseDeChampionnat(G) && !T.curved) {
        const q = Math.min(1, Math.max(0, (dMax - (total - 13)) / 8));
        const loin = G.spectateur ? 0 : Math.min(1, Math.max(0, (dMax - pl.d - 2) / 3));
        pres = q * q * (3 - 2 * q) * (1 - loin * loin * (3 - 2 * loin));
      }
      const tete = Math.min(total, dMax);
      dMin = Math.max(dMin, pl.d - 7); dMax = Math.min(dMax, pl.d + 7);
      // le joueur d'abord : le cadre ne va qu'a mi-chemin vers le milieu de ses voisins
      // le recentrage et le recul se font lentement : un voisin qui entre dans le cadre
      // ou en sort ne fait plus sauter le plan
      const k = Math.min(1, (dt || 0.016) * 1.1);
      const decalVoulu = 1.5 + ((dMin + dMax) / 2 - pl.d) * 0.5, ecartVoulu = dMax - dMin + 4;
      if (!profilPret) { profilDecal = decalVoulu; profilEcart = ecartVoulu; profilPret = true; }
      profilDecal += (decalVoulu - profilDecal) * k; profilEcart += (ecartVoulu - profilEcart) * k;
      let centre = pl.d + profilDecal; const ecart = profilEcart;
      if (G.spectateur) centre += (tete - 1 - centre) * pres;
      const milieu = (nCouloirs - 1) / 2;
      const f = ici(T.pos(centre, milieu)), hf = capIci(T.heading(centre, milieu));
      const fx = Math.sin(hf), fy = -Math.cos(hf);                 // vers la pelouse
      // EN PORTRAIT, UN PROFIL DE TROIS QUARTS. Le champ horizontal d'un telephone tenu
      // droit ne fait qu'une trentaine de degres : de profil pur, la piste n'etait plus
      // qu'une bande au milieu de l'ecran et les coureurs des points (mesure du 22/10,
      // 375 x 812). Un peu en arriere et plus haute, la camera range l'ecart dans la
      // profondeur — le premier en haut, les suivants plus bas. Ecran large : profil pur.
      // plus de profil et plus haut que le premier essai (0,55 et 5,4 m : « manque de
      // hauteur ou plus une vue de profil ») : de haut, la piste garde sa place a l'image
      const arriere = camera.aspect >= 1 ? 0 : P_ARRIERE;
      const demiChamp = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
      // « trop loin » a 11-22 m (l'auteur, 22/10) : 8 a 14 m en portrait, 8 a 18 m en large
      const D = (1 - ARRIVEE_PRES * pres) * P_LOIN * (arriere ? Math.min(14, Math.max(8, 5 + ecart * 0.5))
        : Math.min(18, Math.max(8, ecart / (2 * Math.tan(demiChamp)) + nCouloirs * LANE_W / 2)));
      const ax2 = Math.cos(hf), ay2 = Math.sin(hf);
      const lat = Math.sqrt(1 - arriere * arriere);
      voulu.lerp(_c3.set(f[0] + (fx * lat - ax2 * arriere) * D, -(f[1] + (fy * lat - ay2 * arriere) * D), (camera.aspect >= 1 ? 4.2 : profilBas ? 3.4 : P_HAUT) * (1 - ARRIVEE_PRES * pres)), b);
      // visant sous les coureurs : ils montent dans l'image, au-dessus des touches
      vise.lerp(_d3.set(f[0] + ax2 * arriere * 3, -(f[1] + ay2 * arriere * 3), camera.aspect >= 1 ? -0.6 : profilBas ? 1.3 : 0), b);
    }
    // LE PLAN DU JEU 2D (« garde le plan de camera du jeu 2D et integre-le dans la version 3D »,
    // l'auteur, 23/10 ; les nuits du molosse le gardent toujours). La projection du 2D
    // (sprinter-app.js, ground) regarde le monde en diagonale, de l'angle de `C.ISO_*` (26,6° au
    // sprint, celui de la nuit au molosse), a l'echelle de scaleM : la camera se tient dans la
    // diagonale du monde 2D (tourne de 14° sur un tour, comme lui), vise comme lui le couloir 3 a
    // la hauteur du coureur, au centre de l'image, et un champ etroit de loin tient l'echelle
    // a peu pres fixe, comme l'axonometrie.
    if (plan2D) {
      const Cj = (globalThis as any).SprinterApp?.C;
      const deg = Cj ? Math.atan2(Cj.ISO_SIN, Cj.ISO_COS) : Math.atan(0.5);
      // LA HAUTEUR EXACTE DE LA VUE 2D (tools/blender/decors/vue.py) : une orthographique qui
      // regarde le long de (1, 1, -2 sin) — tan(hauteur) = racine2 . sin(angle), 32,3° au sprint.
      // L'ancienne formule, asin(tan), tombait juste au sprint (30°) mais a 7° la nuit au lieu
      // de 9,8° : le plan 2D du molosse se couchait au ras du sol, comme la camera de depart
      // (« elle n'a pas recupere le plan de la 2D », l'auteur, 23/10). Voir aussi `etire2D`.
      const elev = Math.atan(Math.SQRT2 * Math.sin(deg));
      etire2D = Math.cos(deg) * Math.SQRT2 / Math.sqrt(2 * Math.sin(deg) ** 2 + 1);
      const VW = renderer!.domElement.clientWidth || 375, VH = renderer!.domElement.clientHeight || 812;
      const ui = Math.max(0.62, Math.min(1.7, Math.min(VW / 430, VH / 660)));
      const haut = VH / (ui * (G.race && G.race.arc > 0 ? 44 : 30) * (G.zoomMode || 1));
      const D = haut / (2 * Math.tan(CHAMP_2D * Math.PI / 360));
      // vers la camera : (-1, -1) dans le repere tourne du 2D, ramene au monde, puis en 3D
      const rot = T.curved ? -14 * Math.PI / 180 : 0, wc = Math.cos(rot), ws = Math.sin(rot);
      const dx = sx * (-wc - ws) / Math.SQRT2, dy = sx * (ws - wc) / Math.SQRT2;
      const c = ici(T.pos(pl.d, pl.lane));
      voulu.set(c[0] + dx * D * Math.cos(elev), -(c[1] + dy * D * Math.cos(elev)), D * Math.sin(elev));
      vise.set(c[0], -c[1], 0);
    }
    // LA CAMERA SUR RAIL des finales olympiques (« ajoute ce type de plan de camera », l'auteur,
    // 23/10, d'apres la vue de cote des 100 m de 2008-2016) : cote pelouse, a hauteur d'homme,
    // elle roule avec le joueur, un peu devant lui — il vient vers elle, de trois quarts —, au
    // teleobjectif, la tribune en fond ; les couloirs interieurs passent devant elle.
    // TOUT LE PELOTON DANS LE CADRE (« un cadrage qui permet de voir tout le monde dans la course
    // en direct », l'auteur, 23/10) : elle mesure le peloton le long de la piste, du dernier au
    // premier — le decalage des couloirs en virage compris —, se tient au milieu et recule juste
    // assez pour qu'il tienne dans l'image ; recul et centre glissent, sans a-coup.
    if (rail) {
      const axe = (nCouloirs - 1) / 2, s0 = Math.max(0, pl.d);
      const f0 = ici(T.pos(s0, axe)), hf = capIci(T.heading(s0, axe));
      const tx = Math.cos(hf), ty = Math.sin(hf), nx = Math.sin(hf), ny = -Math.cos(hf);
      const qj = ouCourt(T, pl), sj = (qj[0] - f0[0]) * tx + (qj[1] - f0[1]) * ty;
      let sMin = sj, sMax = sj;
      for (const r of G.runners) if (r && r.look && !r.retour) {
        const q = ouCourt(T, r), s = (q[0] - f0[0]) * tx + (q[1] - f0[1]) * ty;
        sMin = Math.min(sMin, s); sMax = Math.max(sMax, s);
      }
      // UNE FENETRE DE 24 M AUTOUR DU JOUEUR (« meme probleme et pire », l'auteur, 24/10, sur un 400 m
      // couche avec 90 m d'avance) : le peloton entier tant qu'il est groupe ; etale, la camera reculait
      // jusqu'a 60 m et les coureurs n'etaient plus que des points
      sMin = Math.max(sMin, sj - 12); sMax = Math.min(sMax, sj + 12);
      // EN PORTRAIT, DE TROIS QUARTS ARRIERE ET PLUS HAUT : de pur profil, un peloton etale ne
      // tenait dans un telephone tenu droit qu'a 60 m, les coureurs en points ; de biais, l'ecart
      // passe dans la profondeur (le premier en haut). Ecran large : profil pur.
      const portrait = camera.aspect < 1, biais = portrait ? 0.6 : 0, cb = Math.cos(biais), sb = Math.sin(biais);
      // ecran large : un champ plus ouvert et plus de marge (« agrandis la zone de la camera », 24/10)
      const demiH = Math.atan(Math.tan((portrait ? 40 : 32) * Math.PI / 360) * camera.aspect);
      // EN PAYSAGE, LE CLASSEMENT COUVRE LE TIERS GAUCHE (24/10 : le joueur y passait dessous). Au rail,
      // on court vers la gauche de l'image : la camera vise un peu devant, et la course tient dans les
      // sept dixiemes de droite.
      const utile = portrait ? 1 : 0.7, devant = portrait ? 0 : 0.13;
      const Dv = Math.min(portrait ? 40 : 60, Math.max(portrait ? 8 : 10, ((sMax - sMin) * cb + (portrait ? 6 : 10)) / (2 * Math.tan(demiH) * utile)));
      const cv = (sMin + sMax) / 2 + 0.8 + devant * 2 * Dv * Math.tan(demiH);
      if (!railPret) { railC = cv; railD = Dv; railPret = true; }
      const k = Math.min(1, (dt || 0.016) * 1.5);
      railC += (cv - railC) * k; railD += (Dv - railD) * k;
      const cx = f0[0] + tx * railC, cy = f0[1] + ty * railC;
      // de plus loin, un peu plus haut : les couloirs interieurs ne cachent pas tout le reste
      const vx = nx * cb - tx * sb, vy = ny * cb - ty * sb;
      // ecran large : plus haut et visant plus bas — a hauteur d'homme, les tribunes prenaient les deux
      // tiers de l'image et la piste n'etait qu'une bande derriere les touches
      voulu.set(cx + vx * railD, -(cy + vy * railD), portrait ? 2 + railD * 0.22 : 1.6 + railD * 0.14);
      vise.set(cx, -cy, portrait ? 1.0 : 0.5);
    } else railPret = false;
    // LES DEUX PLANS DES VIDEOS (17/11). La camera ne bouge pas, elle pivote : elle vise le milieu du peloton, a
    // mi-chemin du joueur, et son champ se resserre a mesure qu'il est loin (un telephone qui zoome).
    // - `bord` (la premiere video) : debout au bord de la piste, cote des derniers couloirs, aux deux tiers du
    //   60 m, a hauteur d'homme. Ils arrivent de loin, passent devant elle, et finissent de dos.
    // - `tribune` (la seconde) : en haut des gradins, derriere l'arrivee et cote couloir 1, face a la course :
    //   toute la ligne droite en enfilade, les coureurs viennent vers elle.
    if (fixe) {
      const total = T.total || 60;
      let sd = 0, n = 0;
      for (const r of G.runners || []) if (r && r.look && !r.retour) { sd += Math.max(0, r.d || 0); n++; }
      const dCentre = n ? (sd / n + Math.max(0, pl.d)) / 2 : Math.max(0, pl.d);
      const milieuC = (nCouloirs - 1) / 2;
      const c = ici(T.pos(Math.min(total + 8, dCentre), milieuC));
      const q = fixe === 'bord'
        ? ici(T.pos(total * 0.68, nCouloirs + 1.6))
        : ici(T.pos(total + 20, -6));
      // (`tribune` : DEBOUT SUR LA COURSIVE du virage, derriere le tapis, a hauteur d'oeil — 17/11, « il faut que ca
      // fonctionne », l'auteur. A 9,3 m, relevee encore du virage, la camera flottait a 10,6 m dans les fermes,
      // sans rien de la tribune autour d'elle.)
      voulu.set(q[0], -q[1], fixe === 'bord' ? 1.65 : OEIL_COURSIVE);
      vise.set(c[0], -c[1], fixe === 'bord' ? 1.0 : 0.6);
      // ~18 m de large au peloton (huit couloirs et leurs bords), en champ vertical
      const dist = Math.max(1, Math.hypot(q[0] - c[0], q[1] - c[1]));
      // (de la tribune, ~85 m du depart : le telephone zoome plus serre)
      champFixe = Math.max(fixe === 'bord' ? 22 : 10, Math.min(55, 2 * Math.atan(9 / (dist * camera.aspect)) * 180 / Math.PI));
    }
    // LES PLANS DU SPECTATEUR (voir vueSpectacle)
    const spectacle = vueSpectacle(G, T);
    if (spectacle) {
      const total = T.total || 60, milieu = (nCouloirs - 1) / 2;
      let dl = 0, dq = Infinity, sd = 0, n = 0;
      for (const r of G.runners || []) if (r && r.look && !r.retour) {
        const d = Math.max(0, r.d || 0); dl = Math.max(dl, d); dq = Math.min(dq, d); sd += d; n++;
      }
      if (!n) { dl = Math.max(0, pl.d || 0); dq = dl; sd = dl; n = 1; }
      if (specPour !== T) { specPour = T; specVariante = Math.random() < 0.5 ? 'rail' : 'face'; specPlan = ''; }
      const forceVar = Q.get('spectacle');
      if (forceVar === 'rail' || forceVar === 'face') specVariante = forceVar;
      // le premier ne recule jamais : une fois a l'arrivee, on y reste (et apres la ligne aussi)
      const enCourse = G.state === 'race' || G.state === 'falseout';
      const phase = !enCourse && G.state === 'count' ? 'depart' : dl < 9 && enCourse ? 'depart' : dl < total - 10 ? specVariante : 'arrivee';
      if (phase !== specPlan) { specPlan = phase; camPret = false; specCoupe = true; }
      // le centre du peloton : la moyenne, tiree vers la tete (c'est la tete qu'on regarde)
      const dc = Math.min(dl, (sd / n + dl) / 2), dqc = Math.max(dq, dl - 10);
      const aPos = (d: number, l: number) => ici(T.pos(d, l));
      // le champ vertical qui tient `large` metres en largeur a `dist` metres, borne
      const champPour = (large: number, dist: number, min: number, max: number) =>
        Math.max(min, Math.min(max, 2 * Math.atan(Math.tan(Math.atan(large / 2 / Math.max(1, dist))) / camera.aspect) * 180 / Math.PI));
      if (phase === 'depart') {
        const q = aPos(13, nCouloirs + 0.9), c = aPos(Math.max(0, dc - 1), milieu);
        voulu.set(q[0], -q[1], 0.45); vise.set(c[0], -c[1], 0.7);
        champSpec = champPour(11, Math.hypot(q[0] - c[0], q[1] - c[1]), 24, 66);
      } else if (phase === 'rail') {
        const ecart = dl - dqc + 5;
        // (juste derriere le dernier couloir et en hauteur : plus loin, la cage de lancer de la salle passe devant)
        const q = aPos(dc, nCouloirs + 1.6), c = aPos(dc, milieu);
        voulu.set(q[0], -q[1], 3.0); vise.set(c[0], -c[1], 0.6);
        champSpec = champPour(ecart, Math.hypot(q[0] - c[0], q[1] - c[1]), 26, 72);
      } else if (phase === 'face') {
        const q = aPos(total + 18, milieu), c = aPos(dc, milieu);
        voulu.set(q[0], -q[1], 2.0); vise.set(c[0], -c[1], 0.9);
        // (sept metres de large, pas les huit couloirs : en portrait, tenir toute la largeur rendait les coureurs minuscules)
        champSpec = champPour(camera.aspect < 1 ? 7 : nCouloirs * LANE_W + 2, Math.hypot(q[0] - c[0], q[1] - c[1]), 8, 50);
      } else {
        const q = aPos(total + 2, nCouloirs + 4.5), c = aPos(total - 5, milieu);
        voulu.set(q[0], -q[1], 2.6); vise.set(c[0], -c[1], 0.8);
        champSpec = champPour(14, Math.hypot(q[0] - c[0], q[1] - c[1]), 30, 72);
      }
    } else specPlan = '';
    // LA VUE DU COUREUR (voir vuePOV) : dans les blocs, l'oeil au ras de la piste, qui regarde la ligne ; au coup de
    // pistolet, il se redresse sur les dix premiers metres — c'est la mise en action — et regarde au loin, l'arrivee.
    const pov = vuePOV(G) && pl === G.player;
    if (pov) {
      const k = ((pl.look && pl.look.h) || 1.8) / 1.8;
      const u0 = G.state === 'race' ? Math.min(1, Math.max(0, (pl.d || 0) / 10)) : 0, u = u0 * u0 * (3 - 2 * u0);
      // le pas : une foulee de ~2,2 m, deux appuis ; a peine, et seulement une fois redresse
      const pas = G.state === 'race' ? Math.sin((pl.d || 0) * Math.PI / 1.1) * 0.02 * u : 0;
      const roulis = G.state === 'race' ? Math.sin((pl.d || 0) * Math.PI / 2.2) * 0.015 * u : 0;
      const oeil = (0.62 + (1.66 - 0.62) * u) * k;
      // (l'oeil ne recule qu'une fois parti : en reculant plus tot, il verrait ses propres blocs, vides)
      const large = ouverturePOV(G);
      const av = 0.25 + 0.05 * u - large * (camera.aspect < 1 ? RECUL_POV.droit : RECUL_POV.couche);
      voulu.set(p[0] + av * ax + roulis * ix, -(p[1] + av * ay + roulis * iy), oeil + 0.15 * large + Math.abs(pas));
      // la visee : 4 m devant, au sol, dans les blocs ; 18 m devant, regard plonge de quelques degres, en course (plus de piste, moins de toit)
      const loinV = 4 + 14 * u;
      vise.set(p[0] + loinV * ax, -(p[1] + loinV * ay), oeil * 0.15 * u);
    }
    if (pov !== povAvant) { povAvant = pov; if (pov) camPret = false; }
    // LA NUIT DU MOLOSSE, L'AUTRE PLAN : UNE CAMERA DE POURSUITE (« recree l'evenement le molosse
    // en full 3D », l'auteur, 23/10). De face, le coureur vient vers nous et la bete grandit dans
    // son dos, les yeux dans la brume. Le depart garde notre camera, la bascule se fait sur les
    // six premiers metres ; plus la bete est loin, plus la camera recule et vise derriere.
    if (nuitDuMolosse && !DOS && !plan2D && !rail) {
      const ch = G.obstacles && G.obstacles.molosse ? G.obstacles.chasse : null;
      const e = ch ? Math.min(22, Math.max(0, pl.d - ch.d)) : 12;
      const v = Math.min(1, Math.max(0, pl.d / 6)), nb = v * v * (3 - 2 * v);
      const av = 6.2 + e * 0.12, cote = 1.8;
      voulu.lerp(_c3.set(p[0] + av * ax + cote * ix, -(p[1] + av * ay + cote * iy), 3.1 + e * 0.04), nb);
      vise.lerp(_d3.set(p[0] - e * 0.3 * ax, -(p[1] - e * 0.3 * ay), 0.8), nb);
    }
    // LA CAMERA DU SAUT (« camera de cote », l'auteur, 27/11) : cote pelouse, face a la piste d'elan, a hauteur
    // d'homme, comme la television. Elle roule avec le sauteur, un peu devant lui pour lui laisser la place ou il
    // va ; en l'air et dans le sable, elle garde l'appel et la fosse dans le meme cadre. En portrait, elle recule.
    if (saut3D && saut3D.epreuve === 'hauteur' && !DOS) {
      // LA HAUTEUR : une camera POSEE, comme a la television, a cote d'un montant, a vingt degres du plan
      // de la barre (la 2D regarde a vingt-cinq degres du profil, hauteur-course.js, ROT_VUE) : le dos qui
      // s'enroule au-dessus de la barre se voit de cote. Plus de face, le corps couche filait vers l'objectif
      // et l'athlete semblait rester debout. Elle tourne la tete pour le suivre dans le J, puis se cale sur la barre.
      const S = saut3D.sautoir;
      const D = camera.aspect >= 1 ? 8 : 11;
      const w = (x: number, y: number) => { const [d, h] = sautoir3D.monde(x, y); return ici(T.posDemi(d, 0, h)); };
      const c = w(S.x - 0.34 * D, S.y - 0.94 * D), b = w(S.x + 0.3, S.y);
      const pres = saut3D.phase === 'elan' ? Math.min(1, Math.max(0, (saut3D.s - 4) / 16)) : ['attente', 'repos', 'refus'].includes(saut3D.phase) ? 0 : 1;
      const k = 0.9 * pres * pres * (3 - 2 * pres);
      // sur sa marque, elle est a cote de lui (cote pelouse, comme a la longueur) ; elle rejoint sa place
      // a mesure qu'il entre dans le J
      const pr = 1 - k / 0.9, Dp = camera.aspect >= 1 ? 4.5 : 6.5;
      voulu.set(c[0] + (p[0] + Dp * ix - c[0]) * pr, -(c[1] + (p[1] + Dp * iy - c[1]) * pr), (camera.aspect >= 1 ? 1.5 : 1.9) - 0.2 * pr);
      vise.set(p[0] + (b[0] - p[0]) * k, -(p[1] + (b[1] - p[1]) * k), 0.9 + 0.5 * pres);
    } else if (saut3D && !DOS && saut3D.verdict && !saut3D.verdict.fini) {
      // LE GROS PLAN SUR LA PLANCHE (l'auteur, 23/12 : « un zoom sur la plasticine pour indiquer de combien de cm le
      // saut est mordu ») : au ras du sol, cote pelouse, en coupe franche ; elle s'approche pendant que la regle avance.
      const v = saut3D.verdict, Yp = saut3D.pisteY, portrait = camera.aspect < 1;
      const w = (x: number, y: number) => { const [d, h] = sautoir3D.monde(x, y); return ici(T.posDemi(d, 0, h)); };
      const o = w(saut3D.ligne, Yp), u1 = w(saut3D.ligne + 1, Yp), v1 = w(saut3D.ligne, Yp - 1);
      const fx = u1[0] - o[0], fy = u1[1] - o[1];
      const sg = ((v1[0] - o[0]) * ix + (v1[1] - o[1]) * iy) >= 0 ? -1 : 1, lx = (v1[0] - o[0]) * -sg, ly = (v1[1] - o[1]) * -sg;
      v.cote3D = sg;                                                  // (la regle se trace du cote ou l'on regarde)
      const champ = portrait ? 34 : 26;
      const D = Math.max(0.8, largeurDuPlan(v) / (2 * Math.tan(champ * Math.PI / 360) * Math.min(1, camera.aspect)));
      const c = w(saut3D.ligne + centreDuPlan(v), v.pied3D && v.pied3D.y != null ? v.pied3D.y : Yp);
      const haut = v.sorte === 'mordu' ? 0.50 : 0.70, recul = 0.20, cote = Math.sqrt(1 - haut * haut - recul * recul);
      voulu.set(c[0] + D * (cote * lx - recul * fx), -(c[1] + D * (cote * ly - recul * fy)), 0.02 + D * haut);
      vise.set(c[0], -c[1], 0.02);
      champSaut = champ; planSaut = 'planche'; coupeSaut = true;       // (elle est tenue a chaque image : rien ne la lisse)
    } else if (saut3D && !DOS && !PLANS_SAUT && sautoir3D.cadre && sautoir3D.cadre()) {
      // LE SUIVI DE LA 2D, EN 3D. Ni coupe ni plan fixe : une camera qui roule avec lui, de trois quarts arriere,
      // cote pelouse, en hauteur — l'angle de la vue de Sprinter. Ce qu'elle vise et a quelle distance, c'est la 2D
      // qui le dit (longueur-course.js) :
      //   - le point vise : quelques metres devant lui, plus loin a mesure qu'il accelere ; en l'air, il glisse vers
      //     le point de chute ; dans le sable, juste devant les talons (viseLeLong) ;
      //   - le zoom : pres sur la marque, il recule avec la vitesse, se resserre sur la planche, gros plan sec a
      //     l'appel, s'ouvre pour le vol, coup de zoom a l'impact, plan serre sur le sable (cadreLeLong, zoomer).
      //     Zoomer deux fois plus, c'est etre deux fois plus pres : la distance est ZOOM_REF / zoom.
      // La secousse de l'appel et de l'impact (G.shake) est posee plus bas, comme le tremblement du depart.
      const K = sautoir3D.cadre();
      const w = (x: number, y: number) => { const [d, h] = sautoir3D.monde(x, y); return ici(T.posDemi(d, 0, h)); };
      const Y = saut3D.pisteY, portrait = camera.aspect < 1;
      const o = w(0, Y), u1 = w(1, Y), v1 = w(0, Y - 1);
      const fx = u1[0] - o[0], fy = u1[1] - o[1];                    // le long de l'elan, vers la fosse
      const sg = ((v1[0] - o[0]) * ix + (v1[1] - o[1]) * iy) >= 0 ? -1 : 1;
      const lx = (v1[0] - o[0]) * -sg, ly = (v1[1] - o[1]) * -sg;     // vers la pelouse (le cote camera)
      const ph = saut3D.phase;
      // (le gros plan de la celebration : la 2D le pose devant lui, en bas de l'image ; de trois quarts arriere, la
      //  camera le vise lui, sinon il sort du cadre par le bord)
      const fete = ph === 'reception' && saut3D.celebre && saut3D.reception && saut3D.reception.t > 1.2;
      const c = w(K.vise[0], Y);
      // UNE FOIS SORTI DU SABLE, ELLE LE SUIT LUI (23/12) : elle visait la ligne du milieu, a la place du coureur du
      // moteur ; sorti de cote, il glissait vers le bord de l'image a mesure qu'il marchait
      const tR = ph === 'reception' && saut3D.reception ? saut3D.reception.t : 0, uS = fete ? 1 : Math.min(1, Math.max(0, (tR - 1.6) / 1.4)), mS = uS * uS * (3 - 2 * uS);
      if (mS) { c[0] += (p[0] + 0.4 * fx - c[0]) * mS; c[1] += (p[1] + 0.4 * fy - c[1]) * mS; }
      const k = Math.max(0.45, Math.min(1.8, ZOOM_REF / Math.max(0.5, K.zoom)));
      const arriere = (portrait ? 6.4 : 5.2) * k, cote = (portrait ? 4.2 : 3.4) * k, haut = (portrait ? 3.6 : 2.9) * k;
      voulu.set(c[0] - arriere * fx + cote * lx, -(c[1] - arriere * fy + cote * ly), haut);
      // les yeux levent avec lui en l'air (la 2D vise plus haut dans le vol), et retombent sur le sable
      const hv = ph === 'vol' && saut3D.vol && saut3D.vol.hauteur ? Math.max(0, saut3D.vol.hauteur(saut3D.vol.t) - 0.9) : 0;
      vise.set(c[0], -c[1], 0.7 + 0.6 * hv);
      // LA SEANCE DE COURSE D'ELAN (carriere, ElanAthlete.tsx) : entre deux essais, un panneau tient le bas de l'ecran.
      // L'athlete attend a sa marque dans la part qui reste, la piste d'elan devant lui : on vise plus bas d'autant.
      if (ph === 'repos' && G.reglagesSaut) {
        // (presque dans l'axe : la piste file devant lui jusqu'au sable, et sa marque, le fanion, est dessus)
        const R = portrait ? 5.4 : 4.8, a = w(K.x, Y), voile = portrait ? 0.46 : 0.06, cote = portrait ? -0.34 : -2.1;   // (en paysage, le panneau tient la droite)
        voulu.set(a[0] - 0.97 * R * fx + 0.25 * R * lx, -(a[1] - 0.97 * R * fy + 0.25 * R * ly), 2.35);
        vise.set(a[0] + 0.9 * fx + cote * lx, -(a[1] + 0.9 * fy + cote * ly), 0.95 - voile * R * Math.tan(camera.fov * Math.PI / 360));
      }
      // (elle revient de la planche en coupe franche, elle aussi)
      if (planSaut === 'planche') { coupeSaut = true; camera.fov = portrait ? 50 : 40; }
      champSaut = 0; planSaut = '';
      sautSuivi = true;
    } else if (saut3D && !DOS) {
      // LA LONGUEUR ET LE TRIPLE EN TROIS PLANS, COMME A LA TELEVISION (« leurs niveaux de graphisme et de
      // details », l'auteur, 2/12, d'apres les videos d'un jeu mobile : references-jeu-mobile-sauts/) :
      //   poursuite  pendant l'elan, de trois quarts arriere, en hauteur : on voit ou il va, la fosse au bout ;
      //   large      a sept metres de la planche, COUPE : de cote, de loin, la planche et toute la fosse dans
      //              le cadre — le vol et la reception se lisent en entier ;
      //   resultat   une fois assis dans le sable, COUPE : de face, serre, a hauteur d'homme.
      // Le jeu ne change pas : la camera ne lit que l'etat du saut (longueur-course.js).
      const w = (x: number, y: number) => { const [d, h] = sautoir3D.monde(x, y); return ici(T.posDemi(d, 0, h)); };
      const Y = saut3D.pisteY, xa = G.player ? G.player.d : 0, portrait = camera.aspect < 1;
      const o = w(xa, Y), u1 = w(xa + 1, Y), v1 = w(xa, Y - 1);
      const fx = u1[0] - o[0], fy = u1[1] - o[1];                    // le long de l'elan, vers la fosse
      // le cote camera : celui de la pelouse (le juge et le panneau des distances sont en face, sautoir.ts)
      const sg = ((v1[0] - o[0]) * ix + (v1[1] - o[1]) * iy) >= 0 ? -1 : 1;
      const cam = (x: number, dy: number) => w(x, Y + sg * dy);
      const ph = saut3D.phase, rec = saut3D.reception;
      const assis = (ph === 'reception' && rec && rec.t > 1.15) || (saut3D.drapeau && saut3D.drapeau.age > 0.9 && ph !== 'vol');
      const proche = saut3D.ligne - xa < (saut3D.epreuve === 'triple' ? 9 : 7);
      const voulPlan = assis ? 'resultat' : (ph === 'attente' || ph === 'repos' || (ph === 'elan' && !proche)) ? 'poursuite' : 'large';
      if (voulPlan !== planSaut) { planSaut = voulPlan; coupeSaut = true; }
      if (planSaut === 'poursuite') {
        // derriere lui, un peu cote pelouse, en hauteur ; elle regarde loin devant : la planche, puis la fosse
        const q = cam(xa - (portrait ? 5.2 : 4.4), portrait ? 2.0 : 1.7);
        voulu.set(q[0], -q[1], portrait ? 2.5 : 2.2);
        const c = w(xa + 7, Y);
        vise.set(c[0], -c[1], 0.55);
        champSaut = portrait ? 52 : 44;
      } else if (planSaut === 'large') {
        // posee de cote, loin : elle glisse a peine avec lui et tourne la tete pour le garder au centre
        // (a la longueur, le cadre tient la planche ET la fosse jusqu'aux sauts moyens : il ne suit presque
        // pas ; au triple, quinze metres de bonds, il accompagne)
        const tri = saut3D.epreuve === 'triple';
        // (au dernier bond du triple, le cadre rejoint la fosse ; le lissage de la camera fait le travelling)
        const xc = tri && !(saut3D.bond >= 2 || ph === 'reception') ? saut3D.ligne + 7.5 : saut3D.fosseX + 2.6;
        const D = portrait ? (tri ? 14 : 15) : (tri ? 10.5 : 11.5);
        const xcam = xc + (xa - xc) * (tri ? 0.55 : 0.12);
        const q = cam(xcam, D);
        // (plus haute que l'oeil : la fosse s'ouvre dans l'image au lieu d'etre une bande, comme a la reference)
        voulu.set(q[0], -q[1], portrait ? 4.2 : 3.4);
        const xv = xc + (xa - xc) * (tri ? 0.85 : 0.3);
        const c = w(xv, Y);
        const haut = ph === 'vol' && saut3D.vol && saut3D.vol.hauteur ? Math.max(0, saut3D.vol.hauteur(saut3D.vol.t) - 0.9) : 0;
        // (le bandeau du jeu couvre le haut de l'image : on vise au-dessus du sable, le sauteur reste au milieu)
        vise.set(c[0], -c[1], 0.75 + 0.5 * haut);
        champSaut = portrait ? (tri ? 46 : 50) : (tri ? 36 : 38);
      } else {
        // de face, cote camera, serre : il se releve dans le cadre
        const q = cam(xa + (portrait ? 4.6 : 4.0), portrait ? 3.0 : 2.5);
        voulu.set(q[0], -q[1], 1.35);
        vise.set(o[0] + 0.2 * fx, -(o[1] + 0.2 * fy), 0.6);
        champSaut = portrait ? 44 : 34;
      }
    }
    // LE GENERIQUE DANS LA SALLE (scene-generique.ts, poserLeTourDHonneur) : le champion trotte a rebours, la camera
    // le precede, de face, un peu cote pelouse et en hauteur — un salut se regarde de face. Elle y glisse depuis le sacre.
    if (G.state === 'cut' && G.cut && G.cut.kind === 'ending') {
      // posee SUR la piste, deux couloirs et demi plus a l'interieur : sur la tangente, l'anneau la sortait au virage et le
      // muret la ramenait contre lui
      const D = camera.aspect < 1 ? 7 : 6, q = ici(T.pos(Math.max(0, pl.d - D), Math.max(0, (pl.lane | 0) - 2.5)));
      voulu.set(q[0], -q[1], 2.6);
      vise.set(p[0], -p[1], 1.1);
    }
    // LE SURVOL D'AVANT-COURSE (« avant chaque course, un tour de stade pour le presenter
    // pendant qu'on presente l'adversaire ; une camera plongeante qui part du ciel vers le
    // point de depart en douceur », l'auteur, 22/10). Pendant la presentation (cinematique
    // `intro`), la camera tourne lentement au-dessus du stade ; quand le decompte commence
    // — ou tout de suite s'il n'y a pas de presentation —, elle plonge en 1,8 s sur la
    // camera de depart, qu'elle rejoint exactement, avant le coup de pistolet.
    // L'ENTREE DU BOSS, LE CRI DE MEBA (engine.ts, viserLEntree, applaudir) : le moteur pose
    // `viseCamera` et `zoomPres` — un plan serre, a hauteur d'homme, face a lui, cote pelouse.
    // Pas de survol ce decompte-la : de son entree, la camera glisse droit sur celle du depart.
    // (24/10) la presentation de celui qui crie commence avec sa sequence d'avant-depart, pas au
    // moment ou le moteur pose sa camera (0,6 s plus tard) : on le voit plus longtemps
    const criEnCours = G.state === 'count' && !!(G.avantDepart && G.avantDepart.cri && G.avantDepart.reste > 0);
    // (le boss de la Legende qui rend la main est deja debout sur sa ligne : le moteur tient sa camera une image de trop)
    const avB = G.avantDepart, bossParti = !!(avB && avB.entree && avB.entree.jouer && avB.reste <= 0);
    // (celui qui tient sa pose jusqu'au bout se releve hors du cadre : une coupe franche, pas le glissement)
    if (bossParti && avB.entree.coupe) { avB.entree.coupe = false; camPret = false; }
    const entree = G.state === 'count' && (typeof G.viseCamera === 'function' || criEnCours) && !nuitDuMolosse && !bossParti;
    // UN BOSS DE LA LEGENDE A SON PLAN A LUI, sous le projecteur (entree-boss.ts) ; on y entre et on en sort en coupe franche
    const planB = entree ? planDuBoss(G, T, dt || 0.016) : null;
    champBoss = 0;
    if (!!planB !== bossFilme) { bossFilme = !!planB; camPret = false; solPret = false; retourStarter = !planB; }
    if (planB) {
      entreeVue = true;
      if (volLance) volPlonge = -2;
      voulu.copy(planB.pos); vise.copy(planB.vise);
    } else if (entree) {
      entreeVue = true;
      // le cri arrive pendant le survol deja lance : le survol cede, la camera glisse vers lui
      if (volLance) volPlonge = -2;
      const z = Math.max(1, G.zoomPres || 1.6);
      const nom = G.avantDepart && G.avantDepart.entree && G.avantDepart.entree.coureur;
      // CELUI QUI CRIE (engine.ts, applaudir : la camera du cri porte `.cri`) : celui qui applaudit et
      // n'est pas le joueur. Sans cela la camera retombait sur notre coureur, en plan serre (« la
      // presentation, on ne le voit pas assez », l'auteur, 24/10)
      const crieur = ((G.viseCamera as any)?.cri || criEnCours) ? (G.runners || []).find((r: any) => r.look && r.look.clap && !r.isPlayer) : null;
      const lui = (nom && (G.runners || []).find((r: any) => r.name === nom)) || crieur || G.presente || pl;
      // lui, au centre : le moteur vise en 2D un point de son couloir ; en 3D, c'est son corps
      const c = ouCourt(T, lui), h = capIci(T.heading(Math.max(0, lui.d || 0), lui.lane | 0)) - virageApres(T, lui.lane | 0, Math.max(0, lui.d || 0));
      const ex = Math.sin(h), ey = -Math.cos(h), axe = Math.cos(h), aye = Math.sin(h);
      if (crieur && lui === crieur) {
        // SA PRESENTATION : dans son couloir, devant lui et face a lui — ses voisins restent sur les
        // cotes au lieu de passer devant —, assez loin pour le voir en pied, poings au ciel compris,
        // et un lent travelling qui tourne autour de lui pendant qu'il crie et applaudit
        const tt = (G.avantDepart && G.avantDepart.t) || 0, D = camera.aspect < 1 ? 4.8 : 4.0;
        const tour = 0.32 + 0.3 * Math.sin(tt * 0.55 - 0.6), dx = axe * Math.cos(tour) + ex * Math.sin(tour), dy = aye * Math.cos(tour) + ey * Math.sin(tour);
        voulu.set(c[0] + dx * D, -(c[1] + dy * D), 1.45 + 0.15 * Math.sin(tt * 0.4));
        vise.set(c[0], -c[1], 1.15);
      } else if (lui.attitudeBoss) {
        // Trois quarts avant, à l'intérieur du couloir. De profil, les autres
        // partants masquaient le genou de Kerem et le salut de Sora.
        const { cle, t } = lui.attitudeBoss;
        const u = Math.min(1, Math.max(0, (t - 2.6) / 1.2));
        // (il marche : tous du même côté. Kouassi et Sora, pris de plus loin sur le côté, obligeaient la caméra
        // à changer de côté en route, au travers du voisin ; elle s'ouvre une fois qu'il est sur sa ligne)
        const angle = 0.48 + (cle === 'crabe' ? 0.06 : cle === 'reverence' ? 0.20 : 0) * u * u * (3 - 2 * u);
        // Une envergure complète en portrait et les mains levées en paysage.
        const D = Math.max(camera.aspect < 1 ? 3.05 : 3.75, 1.78 / camera.aspect);
        const libre = angleLibre(G, T, lui, c, axe, aye, ex, ey, D, angle);
        if (!angleBoss || angleBoss.lui !== lui || t < angleBoss.t) {
          // DU MONUMENT A LUI, EN COUPE FRANCHE : glisser depuis l'autre bout du stade mangeait la première seconde,
          // les premiers pas des uns et toute la descente du ciel des dieux
          angleBoss = { lui, t, a: libre }; camPret = false;
        } else {
          const pas = 1.5 * (t - angleBoss.t);
          angleBoss.a += Math.max(-pas, Math.min(pas, libre - angleBoss.a)); angleBoss.t = t;
        }
        champBoss = camera.aspect < 1 ? 56 : 46;
        const dx = axe * Math.cos(angleBoss.a) + ex * Math.sin(angleBoss.a);
        const dy = aye * Math.cos(angleBoss.a) + ey * Math.sin(angleBoss.a);
        const vol = Math.max(0, lui.posture?.leve || 0);
        voulu.set(c[0] + dx * D, -(c[1] + dy * D), 1.17 + vol);
        vise.set(c[0], -c[1], 1.06 + vol);
      } else {
        const D = 11 / z;
        voulu.set(c[0] + ex * D + axe * D * 0.3, -(c[1] + ey * D + aye * D * 0.3), 1.6);
        vise.set(c[0], -c[1], 1.0);
      }
    }
    // LA FINALE : pendant la presentation, la camera cadre le nom qui s'ecrit dans le couloir, de haut et
    // de cote (la tribune), comme les plans de Doha — mais au ras de la salle
    if (finaleVue && presente >= 0 && (G.state === 'count' || (G.state === 'cut' && G.cut && G.cut.kind === 'intro'))) {
      const h = capIci(T.heading(7, presente)), ex = Math.sin(h), ey = -Math.cos(h), ax = Math.cos(h), ay = Math.sin(h);
      // LE NOM ENTIER DANS LE CADRE : la distance se deduit du champ horizontal de la camera, pour que ses 9 m et une
      // marge tiennent en largeur, quel que soit l'ecran. (Les reculs fixes d'avant coupaient la fin du nom en paysage,
      // « FONTAIN », sa derniere lettre passant sous la camera, posee 5 m en arriere du centre.) La camera regarde le
      // centre du nom, de cote (la tribune), en arriere et en plongee — la direction d'avant (5, 9, 6,5), qui passe
      // au-dessus des agres de la perche ; jamais plus pres que ses 12,2 m, jamais plus haut que 9,5 m (les fermes du
      // toit descendent a 10,4 m), jamais plus loin que 19 m (au-dela, la coursive et son public passent devant) : en portrait, ou il le
      // faudrait, c'est le champ qui s'elargit (champNom, pose d'un coup : c'est un plan coupe).
      // L'ATHLETE DANS LE CADRE AVEC SON NOM (« les personnages ne sont pas visibles lors de la presentation »,
      // l'auteur, 5/12) : le plan couvre des blocs (7 m derriere le centre du nom, une marge pour le corps) jusqu'au
      // bout du nom. Son centre recule d'autant, et la visee monte a hauteur de hanches.
      // DE PLUS HAUT ET DE PLUS PRES (14/12, l'auteur : « la, c'est encore un peu trop timide, il faut que ca prenne plus
      // de place ») : le couloir se regarde a 50 degres au lieu de 30, les lettres montent d'autant a l'ecran. Le plan
      // s'ouvre serre sur l'athlete et les premieres lettres, puis recule le long du nom pendant qu'il se deroule.
      const debout = camera.aspect < 1, e = Math.max(0, Math.min(1, presenteDepuis / 0.95)), k = e * e * (3 - 2 * e);
      const ARRIERE = 7 + 1.9, AVANT = NOM_DEBUT + nomLong - 7 + 0.2, serre = debout ? 0.66 : 0.72, part = serre + (1 - serre) * k;
      const LARGE = (AVANT + ARRIERE) / 2 * part, decale = -ARRIERE + LARGE;
      // (le toit : jamais plus haut que 9,4 m ; le champ s'elargit pour que le nom tienne en largeur)
      const haut = debout ? 9.4 : 7.6, cote = debout ? 7.2 : 6.4, recul = 1.6, loin = Math.hypot(haut, cote, recul);
      champNom = 2 * Math.atan(LARGE / loin / camera.aspect) * 180 / Math.PI;
      const cx = presenteOu.x + ax * decale, cy = presenteOu.y + ay * decale;
      // (sous le plan, la carte du nom : le couloir passe au-dessus d'elle)
      const bas = debout ? 0.8 : 1.7 * part;
      finCam.set(cx - ax * recul + ex * cote, -(cy - ay * recul + ey * cote), haut);
      finVise.set(cx + ex * bas, -(cy + ey * bas), 0.3);
      finActive = true;
    } else finActive = false;
    // (le tapis du 60 m s'enfonce sous ceux qui le frappent)
    const auTapis = G.ghost && (G.runners || []).indexOf(G.ghost.runner) < 0 ? (G.runners || []).concat([G.ghost.runner]) : G.runners || [];
    if (salleActive && auTapis.some((r: any) => r.creuxTapis != null)) {
      const creux = auTapis.filter((r: any) => r.creuxTapis > 0).map((r: any) => ({ y: ouCourt(T, r)[1], p: r.creuxTapis }));
      if (creux.length || creuxVu) creuserTapis(creux);
      creuxVu = creux.length > 0;
    }
    // dans la salle, la camera monte avec le relevement du virage (vise et voulu : _b et _a, y retourne)
    if (salleActive) {
      // (la camera de course ne passe pas le muret : derriere, les gradins et la coursive)
      if (!(G.state === 'cut' && G.cut && G.cut.kind === 'intro')) { const q = auBordDeLaPiste(_a.x, -_a.y); _a.x = q[0]; _a.y = -q[1]; }
      // CHACUN SUR LE SOL SOUS LUI (« on ne ressent pas les montees et descentes sur l'anneau », l'auteur,
      // 27/10) : montes d'une meme hauteur, camera et visee glissaient sans s'incliner — la pente ne se
      // voyait pas. La camera reste a sa place (plateau ou releve), le coureur monte devant elle.
      // (sauf la camera de la tribune : elle se tient sur la coursive, pas sur le virage releve)
      if (fixe !== 'tribune' || pov || spectacle) _a.z += zSol(_a.x, -_a.y);
      _b.z += zSol(_b.x, -_b.y);
    }
    if (G.state !== 'count' && G.state !== 'race' && G.state !== 'falseout') entreeVue = false;
    // (et l'extinction d'une serie : la camera reste en l'air tant que les lumieres tombent, puis elle plonge)
    const intro = (G.state === 'cut' && G.cut && G.cut.kind === 'intro') || (salleSEteint && G.state === 'count');
    // pas de survol pour la nuit du molosse (« pas de vue aerienne de presentation », l'auteur, 23/10)
    const avant = (intro || G.state === 'count') && !nuitDuMolosse && !entreeVue && !(finaleVue && presente >= 0);
    if (!avant && G.state !== 'race' && G.state !== 'falseout') { volLance = false; volPlonge = -1; }
    if (avant && !volLance) { volLance = true; volT = 0; volPlonge = -1; }
    let survol = false;
    // LE STARTER DIT « A VOS MARQUES » : un plan sur lui, en coupe franche, puis retour sec au plan de course
    const champS = EST_TEST ? planDuStarter(G, T, _starterPos, _starterVise, camera.aspect < 1) : 0;
    if (champS) { volLance = true; volPlonge = -2; }
    else if (champStarter) { camPret = false; retourStarter = true; }
    champStarter = champS;
    // volPlonge : -1 avant la plongee, son instant pendant, -2 une fois finie
    if (volLance && !SURVOL && volPlonge !== -2) {
      volT += dt || 0.016;
      const cx = salleActive ? SURVOL_SALLE.cx : 44, cy = salleActive ? -SURVOL_SALLE.cy : R_CORDE;   // le centre du stade (y retourne : voir monde)
      const tourne = (t: number) => -2.3 + t * 0.32;        // un lent tour de piste, vu de haut
      // dans la salle, sous le toit : un tour du plateau a hauteur de coursive haute
      const orbite = (t: number) => salleActive
        ? _c3.set(cx + Math.cos(tourne(t)) * SURVOL_SALLE.rx, cy + Math.sin(tourne(t)) * SURVOL_SALLE.ry, SURVOL_SALLE.z)
        : _c3.set(cx + Math.cos(tourne(t)) * 125, cy + Math.sin(tourne(t)) * 95, 62 - Math.min(12, t * 1.5));
      if (!intro && volPlonge === -1) {
        // la presentation est finie (ou n'existe pas) : la plongee commence, d'ou l'on est
        volPlonge = volT;
        volDepart.copy(orbite(volT)); volVise0.set(cx, cy, 0);
      }
      const DUREE = 1.8;   // finie avant « prets » : le decompte est court
      const u = volPlonge === -1 ? 0 : Math.min(1, (volT - volPlonge) / DUREE);
      if (u < 1) {
        const e = u * u * u * (u * (u * 6 - 15) + 10);       // tres doux aux deux bouts
        if (volPlonge === -1) { camPos.copy(orbite(volT)); camVise.set(cx, cy, 0); }
        else {
          camPos.lerpVectors(volDepart, voulu, e);
          camPos.z += Math.sin(u * Math.PI) * (salleActive ? SURVOL_SALLE.bosse : 6);   // la plongee s'arrondit (sous le toit, a peine)
          camVise.lerpVectors(volVise0, vise, e);
        }
        camPret = true;
        survol = true;
      } else volPlonge = -2;                                // fini : la camera de course reprend
    }
    if (!survol) {
      // le rail roule avec le peloton, ses cibles glissent deja (railC, railD) : lisse en plus, il trainait d'un metre et demi
      // (au saut, un changement de plan est une COUPE, pas un travelling : longueur, triple)
      const lisse = coupeSaut || planB ? 1 : camPret && !(rail && G.state === 'race') && !(pov && G.state === 'race') && !(spectacle && specPlan === 'rail') ? 1 - Math.exp(-(dt || 0.016) * 6) : 1;
      if (coupeSaut) { coupeSaut = false; if (champSaut) camera.fov = champSaut; }
      camPos.lerp(voulu, lisse); camVise.lerp(vise, lisse);
      camPret = true;
    }
    // LE TOURNAGE (28/10, la video du club de Val-de-Reuil) : un harnais peut poser sa propre camera
    // (globalThis.__tournage.camera(camPos, camVise, vise, G, dt, p) ; reperes du monde, y retourne ; p : le joueur, repere 2D). Rien sans lui.
    const tournage = (globalThis as any).__tournage;
    // (la finale : ce cadrage passe avant la cinematique de presentation)
    if (champStarter) { camPos.copy(_starterPos); camVise.copy(_starterVise); }
    else if (finActive) { camPos.copy(finCam); camVise.copy(finVise); }
    // LA DANSE A LA DEMANDE (danse-victoire.ts, 3/12 : « la camera en gros plan … les perdants en arriere-plan ») :
    // la camera glisse en une seconde a hauteur de buste du danseur, puis s'approche doucement pendant la danse.
    // Elle se place du cote ou il regarde (`face` : 1 vers l'avant de la piste, -1 retourne vers ceux qui sont devant),
    // si bien que les spectateurs, arretes dans son dos, remplissent le fond de l'image.
    if (pl === G.player && pl.danseFete && pl.danseT > 0 && !G.sceneVictoire) {
      const e = Math.min(1, pl.danseT), m = e * e * (3 - 2 * e);
      const sens = G.sceneDanse && G.sceneDanse.danseur === pl && G.sceneDanse.face < 0 ? -1 : 1;
      // (en pied, des pointes a la tete : 4,4 m → 3,8 m, objectif a 1,2 m, vise a 0,85 m — a 3 m les pieds sortaient du cadre)
      const dist = 4.4 - 0.6 * Math.min(1, pl.danseT / Math.max(1, pl.danseFin || pl.danseDuree || 1));
      // (`danseSol` : il danse plus haut que la piste — debout sur le tapis de la hauteur, hauteur-course.js)
      const sol = pl.danseSol || 0;
      _c3.set(p[0] + sens * dist * ax + 0.7 * ix, -(p[1] + sens * dist * ay + 0.7 * iy), 1.2 + sol);
      _d3.set(p[0], -p[1], 0.85 + sol);
      // (les plans d'une danse filmee : la camera se place comme celle de la video, coupe franche d'un plan au suivant ;
      // le danseur regarde l'objectif, sa gauche est a droite de l'image)
      const plan = planDeDanse(pl.danseFete, instantsDeDanse(pl).t);
      if (plan) {
        const h = tailleDuDanseur(pl), dp = plan.dist * h, x = -plan.x * h * etroitesse(camera.aspect);
        _c3.set(p[0] + sens * (dp * ax + x * ix), -(p[1] + sens * (dp * ay + x * iy)), plan.haut * h + sol);
        _d3.set(p[0] + sens * x * ix, -(p[1] + sens * x * iy), (plan.haut + plan.pente * plan.dist) * h + sol);
      }
      // (le premier plan aussi se prend en coupe franche : glisser une seconde depuis l'arrivee mangeait le debut de la danse)
      // (au sautoir aussi, 23/12 : elle est dans son dos ; glisser jusque devant lui, c'etait lui passer au travers, et le perdre)
      const coupe = plan || (saut3D && saut3D.epreuve !== 'hauteur');
      camPos.lerp(_c3, coupe ? 1 : m); camVise.lerp(_d3, coupe ? 1 : m);
    }
    // LE VAINQUEUR D'UN MEETING CELEBRE (danse-victoire.ts, poserVictoire) : la camera coupe devant lui, qu'il soit moi
    // ou un autre, assez loin pour ses bras leves, et s'approche doucement
    const gagnant = vainqueurFilme(G);
    // (celui qu'on garde dans l'image, plus bas, et que suit la zone d'ombre : le joueur, ou le vainqueur qui celebre)
    const sujet = gagnant ? ouMontre(T, gagnant) : p;
    if (gagnant) {
      const q = sujet, hq = capIci(T.heading(gagnant.d, gagnant.lane)) - virageApres(T, gagnant.lane, gagnant.d);
      const sens = G.sceneVictoire.face < 0 ? -1 : 1, bx = Math.cos(hq), by = Math.sin(hq);
      const dist = 5.9 - 0.9 * Math.min(1, gagnant.danseT / 9);
      // son geste le porte d'un pas de cote : on vise son bassin, en douceur, et non son point sur la piste
      const bassin = corps.get(gagnant)?.m.os.get('pelvis');
      if (bassin) {
        _pas.setFromMatrixPosition(bassin.matrixWorld);
        const dx = _pas.x - q[0], dy = _pas.y + q[1], loin = Math.hypot(dx, dy) > 2, k = pasDe === gagnant ? 1 - Math.exp(-(dt || 0.016) * 2.5) : 1;
        pasX += ((loin ? 0 : dx) - pasX) * k; pasY += ((loin ? 0 : dy) - pasY) * k;
      } else pasX = pasY = 0;
      pasDe = gagnant;
      camPos.set(q[0] + pasX + sens * dist * bx + 0.8 * by, -(q[1] + sens * dist * by - 0.8 * bx) + pasY, 1.25);
      camVise.set(q[0] + pasX, -q[1] + pasY, 1.02);
    }
    // LE PLAN D'OUVERTURE D'UNE ETAPE DE LA LEGENDE (06/12/2026) : tant que le boss attend son
    // entree (`attente`, legende.ts), la camera part de la ligne d'arrivee, cote pelouse, et monte
    // en grue en regardant le monument du lieu — il se leve au-dessus des gradins du virage. A la
    // fin du plan, elle coupe sur l'entree du boss (24/12 : le lissage la ramenait en une seconde, et la mangeait).
    const avM = G.avantDepart, Mo = monumentDuStade;
    // Le plan ne part qu'une fois le monument en place (`plan0`, que l'entree du boss attend aussi).
    const Ent = avM && avM.entree;
    if (Mo && Ent && Ent.attente && Ent.plan0 === undefined && G.state === 'count') Ent.plan0 = avM.t || 0;
    if (Mo && Ent && Ent.attente && Ent.plan0 !== undefined && (avM.t || 0) - Ent.plan0 < Ent.attente && G.state === 'count') {
      const u = Math.min(1, ((avM.t || 0) - Ent.plan0) / Ent.attente), e = u * u * (3 - 2 * u);
      if (Mo.axe !== undefined) {
        // (Dion : dans l'axe de la piste, au ras du sol, entre les deux portes — puis elle s'eleve vers le sommet)
        camPos.set(Mo.xCam - 34 + 26 * e, Mo.axe, 1.6 + 3.4 * e);
        camVise.set(Mo.x, Mo.y, Mo.h * (0.34 + 0.2 * e));
      } else {
        camPos.set(Mo.xCam - 22 + 10 * e, 7 - 3 * e, 3 + 11 * e);
        camVise.set(Mo.x, Mo.y, Mo.h * (0.42 + 0.1 * e));
      }
      survol = true;
    }
    // LE SPECTACLE D'OUVERTURE a sa camera, plan par plan (spectacle-3d.ts) ; il rend la main en coupe franche
    const champO = EST_TEST && !finActive && !champStarter ? cameraDuSpectacle(G, camPos, camVise) : 0;
    if (champO) { volLance = true; volPlonge = -2; survol = false; serre = 0; }
    else if (champOuverture) { camPret = false; retourStarter = true; }
    champOuverture = champO;
    if (tournage?.camera) { tournage.camera(camPos, camVise, vise, G, dt || 0.016, p); survol = survol || !!tournage.survol; }
    camera.position.copy(camPos);
    // le toit des tribunes s'efface quand la camera le survole (vue 2D), jamais pendant le survol d'avant-course
    if (toitsStade.length) for (const t of toitsStade) t.obj.visible = survol || camera.position.z < t.zTop - 0.3;
    // (y retourne : voir monde) — l'exterieur ne se montre qu'au survol, camera dehors
    // (sous le cadrage d'un nom, le survol d'avant-course peut encore tourner en coulisse ses 1,8 premieres secondes :
    // la camera n'est pas en survol, et les agres entre elle et le nom s'effacent — sinon les poteaux de la cage de
    // lancer cachaient tout le nom du premier couloir)
    // (et la camera y est deja tournee vers le nom : au changement de couloir, le champ de l'image precedente laissait
    // passer une image avec les agres)
    if (salleActive && cameraSalle) { if (finActive) camera.lookAt(camVise); cameraSalle(camera.position.x, -camera.position.y, camera.position.z, survol && !finActive, camera, camVise); }
    if (salleActive && blocsSalle.length) {
      const partis = !!T.salle && G.state !== 'count' && G.state !== 'cut' && (G.runners || []).every((r: any) => (r.d || 0) > 3);
      for (const b of blocsSalle) b.visible = !partis;
    }
    // LA CAMERA VIT (l'auteur, 22/10 : « cinematique et dynamique ») : au coup de
    // pistolet elle tremble un instant, et son champ s'ouvre avec la vitesse.
    if (G.state === 'race' && etatVu !== 'race') secousse = 0.28;
    etatVu = G.state;
    // LA SECOUSSE DU SAUT (la 2D : G.shake, l'appel et l'impact — longueur-sensations.js ; 1 = neuf pixels) :
    // la toile 2D tremble seule, la camera 3D tremble avec elle
    if ((sautSuivi || planSaut === 'planche') && (G.shake || 0) > 0.01) {
      const f = G.shake * (sautSuivi ? 0.09 : 0.03);   // (au ras de la planche, le moindre pas compte)
      camera.position.x += (Math.random() - 0.5) * f; camera.position.y += (Math.random() - 0.5) * f;
      camera.position.z += (Math.random() - 0.5) * f;
    }
    if (secousse > 0) {
      secousse = Math.max(0, secousse - (dt || 0.016));
      const f = secousse * 0.22;
      camera.position.x += (Math.random() - 0.5) * f; camera.position.z += (Math.random() - 0.5) * f;
    }
    // AU FAUX DEPART, LE JOUEUR DESCEND SOUS LE TEXTE de la cinematique (voir originY, sprinter-app.js) :
    // la camera leve les yeux, en glissant
    const fo = G.state === 'falseout' ? Math.min(1, (G.falseOutT || 0) / 0.8) : 0;
    if (fo > 0) camera.lookAt(camVise.x, camVise.y, camVise.z + fo * fo * (3 - 2 * fo) * 0.2 * camera.position.distanceTo(camVise));
    else camera.lookAt(camVise);
    // (la vue du coureur : un champ large, qui s'ouvre encore avec la vitesse ; en portrait, assez pour voir le couloir
    // voisin quand il revient a sa hauteur)
    const fov = sautSuivi ? (camera.aspect < 1 ? 50 : 40) : saut3D && planSaut && champSaut ? champSaut : spectacle ? champSpec : pov ? (camera.aspect < 1 ? 74 + 38 * ouverturePOV(G) : 62 + 8 * ouverturePOV(G)) + Math.min(1, Math.max(0, (pl.v || 0) / 11)) * 8 : fixe ? champFixe : plan2D ? CHAMP_2D : rail ? (camera.aspect < 1 ? 40 : 32) : champBase + Math.min(1, Math.max(0, (pl.v || 0) / 11)) * 7;
    // (la danse de victoire : le meme champ quel que soit le plan tire — sinon le danseur change de taille d'une course a l'autre)
    const fete = pl === G.player && pl.danseFete && pl.danseT > 0 && !gagnant;
    couperLeHalo(!!gagnant || (!!fete && !!planDeDanse(pl.danseFete, instantsDeDanse(pl).t)));   // (de pres, le halo brulait les blancs)
    if (champOuverture) camera.fov = champOuverture;
    else if (gagnant) camera.fov = 32;
    else if (planB) camera.fov = planB.champ;
    else if (champBoss && !survol) camera.fov = champBoss;   // le même boss, la même taille, quel que soit le champ d'avant
    else if (champStarter) camera.fov = champStarter;
    else if (retourStarter) { camera.fov = fov; retourStarter = false; }
    else if (finActive && champNom > 0) camera.fov = champNom;
    else if (spectacle && specCoupe) { camera.fov = fov; specCoupe = false; }   // une coupe franche : le champ aussi
    else if (fete) {
      const plan = planDeDanse(pl.danseFete, instantsDeDanse(pl).t), e = Math.min(1, pl.danseT), m = e * e * (3 - 2 * e);
      camera.fov = plan ? champDuPlan(plan, camera.aspect) : saut3D && saut3D.epreuve !== 'hauteur' ? 32 : camera.fov + (32 - camera.fov) * Math.max(m, Math.min(1, (dt || 0.016) * 3));
    }
    else if (Math.abs(camera.fov - fov) > 0.05) camera.fov += (fov - camera.fov) * Math.min(1, (dt || 0.016) * 3);
    // LE PIXEL DU 2D N'EST PAS CARRE (vue.py) : un metre en largeur y vaut cos.racine2/racine(2 sin2+1)
    // fois un metre en hauteur — 1,07 au sprint, 1,38 a la nuit du molosse a 7°. Le plan 2D etire
    // donc l'image d'autant ; les autres plans gardent un pixel carre.
    camera.updateProjectionMatrix();
    if (plan2D && etire2D !== 1 && !fete && !gagnant && !planB) {
      camera.projectionMatrix.elements[0] *= etire2D;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    // (la ligne passee, l'image se desserre en fondu, pendant que la camera rejoint ses plans d'habitude)
    serre = champOuverture ? 0 : pov ? ouverturePOV(G) : G.state === 'race' || G.state === 'result' ? serre * Math.exp(-(dt || 0.016) * 4) : 0;
    if (serre > 0.005 && camera.aspect < 1) {
      camera.projectionMatrix.elements[0] *= 1 - SERRE * serre;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    // LE JOUEUR RESTE DANS L'IMAGE (« sur certains plans le joueur n'est plus dans la camera a Jesse Owens et au stade
    // Bernard Amsalem », l'auteur, 28/10 ; mesure : .playwright-mcp/cadre*.js). Deux garde-fous, tous plans, tous stades :
    // 1. s'il s'approche du bord (le rail de la salle, en sortie de virage), la camera tourne vers lui, en douceur ;
    // 2. un mat, un arbre ou une cage d'Amsalem entre la camera et lui est masque le temps de passer.
    // (en course seulement : pendant le decompte, la presentation d'une vedette vise un autre coureur, voir viseCamera.cri)
    // (ni au gros plan sur la planche : le corps du jeu est encore dans le sable, c'est son appel qu'on regarde)
    if (fo === 0 && G.state === 'race' && !pov && !spectacle && planSaut !== 'planche') {
      _joueur.set(sujet[0], -sujet[1], 1);
      camera.updateMatrixWorld();
      let voulu = 0;
      for (let k = 0; k <= 4; k++) {
        const a = k / 4;
        if (a > 0) { _viseCadre.lerpVectors(camVise, _joueur, a); camera.lookAt(_viseCadre); camera.updateMatrixWorld(); }
        _ndc.copy(_joueur).project(camera);
        voulu = a;
        if (Math.abs(_ndc.x) <= BORD_CADRE && Math.abs(_ndc.y) <= BORD_CADRE) break;
      }
      corrCadre += (voulu - corrCadre) * Math.min(1, (dt || 0.016) * 6);
      _viseCadre.lerpVectors(camVise, _joueur, corrCadre); camera.lookAt(_viseCadre); camera.updateMatrixWorld();
    } else corrCadre = 0;
    if (OCCULTANTS.length && amsalemActif && !pov && !spectacle) {
      const vers = _joueur.set(sujet[0], -sujet[1], 1).sub(camera.position), loin = vers.length();
      _rayon.set(camera.position, vers.normalize());
      for (const o of OCCULTANTS) {
        if (!o.parent) continue;
        const b = (o.userData.boite ||= new THREE.Box3().setFromObject(o)) as THREE.Box3;
        const t = _rayon.intersectBox(b, _touche);
        o.visible = !(t && t.distanceTo(camera.position) < loin - 0.6);
      }
    }
    // LA ZONE D'OMBRE AVANCE PAR PAS D'UN TEXEL : collee au joueur au pixel pres, ses bords
    // « nageaient » a chaque image — le sable de la Plage Paradis clignotait sous les panneaux
    const texel = 28 / Math.max(256, soleil.shadow.mapSize.x);
    const ox = Math.round((sujet[0] + 6) / texel) * texel - 6, sy = Math.round(sujet[1] / texel) * texel;
    // LE SOLEIL DU COTE DE LA CAMERA, un peu de biais pour le modele (« les personnages sont trop
    // sombres », l'auteur, 23/10) : face a lui, les coureurs n'etaient que des silhouettes noires.
    // Chaque stade garde la hauteur de son soleil ; il tourne avec la camera, sans a-coup.
    // Le repere du soleil est celui du 2D (y non retourne), celui de la camera est retourne.
    const vx = camPos.x - camVise.x, vy = camVise.y - camPos.y, vn = Math.hypot(vx, vy) || 1;
    const sh = Math.hypot(soleilDecal.x, soleilDecal.y);
    // au rail, au ras du sol, un soleil haut n'eclairait que le dessus des tetes (« ca manque de
    // lumiere », 24/10) : il descend vers la camera et prend les coureurs de face
    _solVoulu.set((vx * 0.87 - vy * 0.5) / vn * sh, (vx * 0.5 + vy * 0.87) / vn * sh, soleilDecal.z * (rail ? 0.45 : 1));
    if (solPret) solCam.lerp(_solVoulu, 1 - Math.exp(-(dt || 0.016) * 2)); else solCam.copy(_solVoulu);
    solPret = true;
    const sd = nuitDuMolosse ? soleilDecal : solCam;
    soleil.position.set(ox + sd.x, sy + sd.y, sd.z);
    soleil.target.position.set(ox + 6, sy, 0);
  }
  if (SURVOL) {
    camera.position.set(-40, R_CORDE + 75, 95);     // y retourne : voir `monde` ; au-dessus des tours proches
    camera.lookAt(46, R_CORDE, 0);
  }
  return pl;
}
