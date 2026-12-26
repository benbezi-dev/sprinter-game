// LES STADES DE LA LEGENDE, inscrits dans la table du moteur — a l'execution.
//
// Une etape de la Legende EST une course d'un one shot dans un stade hors serie, comme
// une nuit du molosse ou un defi de vedette : le moteur pose la piste et sept
// adversaires, le reste se greffe par-dessus (game/legende/legende.ts).
//
// POURQUOI PAS DANS STADES_HORS_SERIE (sprinter-core.js). Ce qui y est ecrit
// VOYAGE : le moteur publie la liste sur un global, et un bundler ne peut pas
// suivre ce qui passe par un global — un stade ferme y est inatteignable, pas
// absent, et ses noms partent dans le paquet public. La Legende ne doit etre
// ni visible ni accessible hors du canal de test (consigne de l'auteur) ; ses
// dix lieux et leurs boss s'inscrivent donc ICI, depuis un morceau que la
// production n'a pas, au moment ou l'on ouvre la Legende.
//
// ILS PASSENT EN DERNIER, ET C'EST LE CONTRAT D'ORDRE QUI LE DEMANDE. L'index
// d'un stade voyage avec les courses (historique, classement, LEVEL_NAMES —
// voir la boucle qui remplit LEVELS dans sprinter-app.js). Poses a la fin,
// apres tous les stades du canal de test, ils ne decalent l'index d'aucun
// autre. Le leur, lui, n'est pas garanti d'une version a l'autre : on le
// relit donc toujours par la clef (`indexDuLieu`), jamais en dur.

import { nomDeLaMusique } from './musiques';
import { ETAPES, DION, type Lieu } from './etapes';
import { EPREUVES, type Epreuve } from './epreuve';
// LES CORPS DES BOSS, faits dans Tripo et rigges par vedette_tripo.py. Sous
// src/assets/legende/ et non dans public/ : hors du canal de test, le greffon
// HORS_PRODUCTION de vite.config.ts ne resout jamais ces imports.
import kouassiGlb from '@/assets/legende/boss/kouassi.glb?url';
import damionGlb from '@/assets/legende/boss/damion.glb?url';
import keremGlb from '@/assets/legende/boss/kerem.glb?url';
import zenithGlb from '@/assets/legende/boss/zenith.glb?url';
import wukongGlb from '@/assets/legende/boss/wukong.glb?url';
import anansiGlb from '@/assets/legende/boss/anansi.glb?url';
import soraGlb from '@/assets/legende/boss/sora.glb?url';
import marcGlb from '@/assets/legende/boss/marc.glb?url';
import yassineGlb from '@/assets/legende/boss/yassine.glb?url';
import theoGlb from '@/assets/legende/boss/theo.glb?url';
import jaydenGlb from '@/assets/legende/boss/jayden.glb?url';
import oliverGlb from '@/assets/legende/boss/oliver.glb?url';
import hermesGlb from '@/assets/legende/boss/hermes.glb?url';
import intiGlb from '@/assets/legende/boss/inti.glb?url';
import chidiGlb from '@/assets/legende/boss/chidi.glb?url';

/**
 * LA DIFFICULTE, ETAPE PAR ETAPE, au 100 m. L'auteur, le 06/10 : « baisse le
 * temps du premier niveau a 8,99, garde le temps du dernier niveau et retranche
 * un dixieme jusqu'au dernier » — 8,99, 8,89, 8,79, 8,69, 8,59, puis 8,42.
 * LE 26/12/2026 (l'auteur : « baisse le temps du premier niveau a 10"45 et suit avec les autres. Celui du dernier niveau
 * ne bouge pour l'instant pas ») : 10,45 au lieu de 10,51 a l'arrivee, soit 0,05 de moins dans la table (0,06 a
 * l'arrivee) a chaque etape, plateau compris, sauf l'apotheose. Le 200 et le 400 m n'ont pas bouge.
 *
 * La Legende s'ouvre a qui a gagne 30 carrieres, donc battu 30 fois la finale
 * ZEZE (8,75 a 9,00 s). L'echelle classique (RACES['100'].ranges) lui serait
 * une promenade. Celle-ci part plus haut et finit plus bas : la plage se gagne
 * a l'echauffement, Hermes court au niveau du meilleur ZEZE, et l'apotheose
 * se joue a quelques centiemes du defi de Meba-Mickael Zeze (8,39 s).
 *
 * `plateau` : la fourchette des six autres couloirs. `boss` : son chrono, FIXE
 * (`cibles`), pour que le battre ne depende pas du tirage — c'est la regle des
 * vedettes. Le boss est toujours le plus rapide du plateau.
 *
 * LE 200 ET LE 400 M (l'auteur, 23/12/2026 : « ouvre la carriere des legendes sur 200 m et 400 m »). Memes boss,
 * memes lieux ; seuls les chronos changent. Ils sont poses sur l'echelle classique de CHAQUE distance, que l'auteur
 * a reglee a la main (PLATEAUX_3D, sprinter-app.js), a la place que le boss du 100 m a sur la sienne : le premier
 * entre le national et le mondial, le cinquieme au niveau du meilleur ZEZE, l'apotheose un cran plus loin. A cadence
 * de frappe egale au 100 m, le premier boss du 400 m aurait deja battu la finale ZEZE : on ne tient pas 45 s la
 * cadence de dix.
 * A l'arrivee (table x ALLURES) les boss courent, PARTOUT PAREIL :
 *   100 m : 10,45  10,33  10,22  10,10  10,04   9,98   9,84
 *   200 m : 20,44  20,28  20,14  20,01  19,95  19,89  19,65
 *   400 m : 45,56  45,38  45,22  45,08  44,99  44,90  44,50
 * (le cinquieme est celui de Dion, ajoute le 25/12/2026 entre le mondial et l'Olympe : les autres n'ont pas bouge)
 * et les battre demande 12 a 22 appuis/s au 100 m, 11 a 19 au 200 m, 9 a 13 au 400 m (tools/legende-test.mjs).
 */
export const DIFFICULTE: Record<Epreuve, { plateau: [number, number]; boss: number }[]> = { '100': [
  { plateau: [9.06, 9.34], boss: 8.94 },      // la plage
  { plateau: [8.96, 9.24], boss: 8.84 },      // le regional
  { plateau: [8.86, 9.14], boss: 8.74 },      // le national
  { plateau: [8.76, 9.04], boss: 8.64 },      // le mondial
  { plateau: [8.62, 8.80], boss: 8.59 },      // Dion — les boss humains reunis
  { plateau: [8.66, 8.94], boss: 8.54 },      // Karman — Hermes
  { plateau: [8.50, 8.75], boss: 8.42 },      // l'apotheose, gardee
], '200': [
  { plateau: [17.75, 18.05], boss: 17.62 },
  { plateau: [17.61, 17.91], boss: 17.48 },
  { plateau: [17.49, 17.79], boss: 17.36 },
  { plateau: [17.38, 17.68], boss: 17.25 },
  { plateau: [17.24, 17.45], boss: 17.20 },
  { plateau: [17.28, 17.58], boss: 17.15 },
  { plateau: [17.04, 17.30], boss: 16.94 },
], '400': [
  { plateau: [36.27, 36.70], boss: 36.07 },
  { plateau: [36.13, 36.56], boss: 35.93 },
  { plateau: [36.00, 36.43], boss: 35.80 },
  { plateau: [35.89, 36.32], boss: 35.69 },
  { plateau: [35.68, 35.98], boss: 35.62 },
  { plateau: [35.75, 36.18], boss: 35.55 },
  { plateau: [35.39, 35.75], boss: 35.23 },
] };

/**
 * L'ALLURE DE LA LEGENDE (l'auteur, 25/12/2026 : « mets les temps comme sur Test 3D »). Le jeu public court environ 3 %
 * moins vite que Test 3D (ALLURE_DU_JOUEUR, CONVERSION_ADVERSAIRES, sprinter-core.js) : ce sont ICI les valeurs de
 * Test 3D, pour la Legende seule. LES DEUX VONT ENSEMBLE : ne reprendre que les chronos des boss rendrait l'apotheose
 * imbattable (40 appuis/s au 100 m) ; joueur et adversaires accelerent donc d'autant, a effort egal.
 * Contrepartie, `horsClassement` (stadeDe) : ces chronos ne valent pas ceux du reste du jeu, ils n'entrent ni a
 * l'historique, ni au TOP 500, ni aux records. La Legende garde les siens (legende.ts, `meilleurs`).
 */
export const ALLURES: Record<Epreuve, { joueur: number; adversaires: number }> = {
  '100': { joueur: 0.8455, adversaires: 1.169 },
  '200': { joueur: 0.8571, adversaires: 1.160 },
  '400': { joueur: 0.7887, adversaires: 1.263 },
};

/** Le remplissage des gradins (fouleDe, sprinter-app.js), de la plage a l'apotheose. */
const FOULE = [0.12, 0.55, 0.78, 0.97, 1.0, 1.0, 1.0];

/**
 * A DION, SEPT CHRONOS FIXES, un par place : aucun des sept n'est du remplissage. Le meneur court `boss`, les six autres se
 * suivent dans la fourchette `plateau`, serres : on se bat contre un mur, pas contre un seul homme. Le chrono va a la
 * place et non au nom, pour que la course soit aussi dure quel que soit le tirage (tirage.ts, tirerLesSept).
 */
function chronosReunis(l: Lieu, e: Epreuve, rang: number): Record<string, number> {
  const { boss, plateau: [lo, hi] } = DIFFICULTE[e][rang];
  return Object.fromEntries([l.boss, ...l.plateau].map((nom, i) => [nom, i === 0 ? boss : +(lo + (hi - lo) * (i - 1) / 5).toFixed(3)]));
}

// LES CARNATIONS DE CHAQUE LIEU. Le tirage d'un plateau (lookFor) puise dans
// une liste nommee ; celles-ci s'ajoutent a SKIN_POOL a l'inscription. Un
// plateau de quartier a San-Pedro ou de Kyoto qui tirerait dans les onze
// carnations du plateau `divers` ne ressemblerait a aucun des deux.
const CARNATIONS: Record<string, string[]> = {
  'legende-ci': ['ebene', 'cacao', 'acajou', 'noisette'],
  'legende-jp': ['porcelaine', 'clair', 'sable', 'miel'],
  'legende-es': ['clair', 'sable', 'olive', 'miel', 'noisette'],
  'legende-ma': ['olive', 'miel', 'ambre', 'bronze', 'sable', 'noisette'],
  'legende-ng': ['ebene', 'cacao', 'acajou'],
  'legende-jm': ['ebene', 'cacao', 'acajou', 'noisette'],
  'legende-tr': ['clair', 'sable', 'olive', 'miel', 'ambre'],
};
const POOL_DU_LIEU: Record<string, string> = {
  menole: 'legende-ci', kyoto: 'legende-jp', kingston: 'legende-jm', izmir: 'legende-tr',
  // l'Olympe : des coureurs de toutes les legendes, toutes les carnations
  dion: 'divers', karman: 'divers', 'karman-wukong': 'divers', 'karman-anansi': 'divers', 'karman-inti': 'divers',
  barcelone: 'legende-es', casablanca: 'legende-ma', abuja: 'legende-ng',
};

/**
 * Le chemin d'un maillage tel que vedette-3d.ts l'attend : relatif a la base
 * du site, qu'il remet lui-meme devant (url(), vedette-3d.ts). Vite rend une
 * adresse deja prefixee (/test/assets/... une fois construit) : on retire ce
 * prefixe, sans quoi il serait double.
 */
function cheminDuMaillage(adresse: string): string | null {
  if (!adresse) return null;
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const a = adresse.startsWith(base) ? adresse.slice(base.length) : adresse;
  return a.replace(/^\//, '');
}

/**
 * LES BOSS : leur maillage Tripo, et leur doublure en tubes.
 *
 * Chaque corps est fait dans Tripo (Smart Mesh + texture) puis rigge, BENBEZI
 * floque sur la tenue, par vedette_tripo.py (`corps`). Le look garde ce que
 * les tubes savent dessiner — couleurs proches de la texture, silhouette,
 * accessoire — car ce sont eux qu'on voit tant que le maillage charge. Ils
 * entrent dans VEDETTES, que `lookFor` consulte avant de tirer un coureur au
 * hasard.
 */
/**
 * Ce qu'un boss qui a son maillage ajoute a son look : le fichier, et l'ecart
 * des epaules et des hanches (`sh`, `hip`) que vedette_tripo.py a LUS sur lui
 * (ligne MORPH de son journal), pour que les mains et les pieds du jeu tombent
 * sur les siens. Les tubes du look restent sa doublure le temps qu'il charge.
 */
function corps(glb: string, sh: number, hip: number) {
  return { morph: { sh, hip }, maillage: cheminDuMaillage(glb), facettes: 48, lisse: true };
}

/**
 * LES DEUX BOSS QUI RESTENT PIEDS NUS (15/11). Tous les autres recoivent des pointes ajustees a leur pied
 * (course-3d/corps.ts, chausserLeMaillage). La marque se pose APRES `look`, qui ne garde que ses propres champs. Elle
 * ne peut pas se lire a la couleur : Chidi Okafor a lui aussi une chaussure couleur de peau, et il se chausse.
 */
const piedsNus = (l: any) => ({ ...l, piedsNus: true });
function looksDesBoss(look: (o: any) => any, SKIN: Record<string, number[]>): Record<string, any> {
  const or: [number, number, number] = [222, 178, 70];
  return {
    // LE MAILLOT DE COTE D'IVOIRE (l'auteur, 06/10) : orange, col et manches
    // verts — sans ecusson ni equipementier, ce sont des marques. Pieds nus :
    // la chaussure prend la couleur de la peau. SON CORPS EST UN MAILLAGE
    // (kouassi.glb) ; `sh` et `hip` sont ceux que vedette_tripo.py lit sur lui
    // (0,73 / 1,14), pour que les mains et les pieds du jeu tombent sur les
    // siens. Les tubes restent sa doublure le temps qu'il charge.
    'Kouassi': piedsNus(look({ build: 'm', skin: [122, 65, 47], jersey: [244, 130, 34], shorts: [244, 244, 240],
      shoe: [122, 65, 47], hair: 'shaved', h: 1.60, gait: 'sharp',
      // (`piedsNus` : course-3d/corps.ts ne lui met pas de pointes — sa fiche le dit, « toujours pieds nus »)
      chaine: [238, 230, 210], ...corps(kouassiGlb, 0.73, 1.14) })),
    'Sora Kanzaki': look({ build: 'm', skin: 'clair', jersey: [246, 244, 240], shorts: [222, 58, 34],
      shoe: [230, 66, 38], hair: 'crop', hairCol: [24, 20, 22], h: 1.76, gait: 'sharp',
      poignet: { col: [222, 58, 34], cote: 1 }, ...corps(soraGlb, 1.02, 1.05) }),
    'Damion Clarke': look({ build: 'm', skin: 'cacao', jersey: [0, 140, 70], shorts: [22, 22, 26],
      shoe: [250, 204, 40], hair: 'fade', h: 1.84, gait: 'whip',
      poignet: { col: [250, 204, 40], cote: 1 }, ...corps(damionGlb, 1.05, 1.03) }),
    'Kerem Aydın': look({ build: 'm', skin: 'olive', jersey: [214, 30, 40], shorts: [244, 244, 240],
      shoe: [244, 244, 240], hair: 'crop', hairCol: [30, 22, 18], h: 1.85, gait: 'power',
      barbe: [30, 22, 18], ...corps(keremGlb, 1.24, 1.22) }),
    'Marc Puig': look({ build: 'm', skin: 'olive', jersey: [40, 168, 196], shorts: [244, 150, 40],
      shoe: [244, 196, 40], hair: 'fade', hairCol: [44, 30, 22], h: 1.82, gait: 'whip',
      lunettes: [30, 30, 36], ...corps(marcGlb, 1.11, 1.01) }),
    'Yassine Benali': look({ build: 'm', skin: 'ambre', jersey: [20, 116, 72], shorts: [176, 30, 42],
      shoe: [244, 240, 232], hair: 'crop', hairCol: [24, 18, 16], h: 1.92, gait: 'base',
      poignet: { col: [120, 72, 40], cote: -1 }, ...corps(yassineGlb, 0.95, 0.95) }),
    'Chidi Okafor': look({ build: 'm', skin: 'ebene', jersey: [22, 150, 82], shorts: [30, 140, 80],
      shoe: [74, 46, 32], hair: 'flattop', h: 1.86, gait: 'power',
      ...corps(chidiGlb, 1.12, 1.18) }),
    'Théo Garnier': look({ build: 'm', skin: 'clair', jersey: [26, 36, 92], shorts: or,
      shoe: or, hair: 'crop', hairCol: [22, 18, 16], h: 1.84, gait: 'whip',
      barbe: [30, 22, 18], ...corps(theoGlb, 1.19, 1.08) }),
    'Jayden Brooks': look({ build: 'm', skin: 'cacao', jersey: [20, 20, 24], shorts: or,
      shoe: or, hair: 'fade', h: 1.83, gait: 'power', chaine: or,
      bandeau: [20, 20, 24], ...corps(jaydenGlb, 1.24, 1.23) }),
    'Oliver Hart': look({ build: 'm', skin: 'porcelaine', jersey: [118, 24, 40], shorts: [30, 26, 34],
      shoe: [246, 220, 190], hair: 'crop', hairCol: [148, 74, 38], h: 1.88, gait: 'base',
      barbe: [148, 74, 38], poignet: { col: or, cote: 1 }, ...corps(oliverGlb, 1.27, 1.14) }),
    // Le plus rapide des dieux grecs : tout d'or et de blanc, le bandeau pour
    // le casque aile, les pointes d'or pour les sandales.
    'Hermès': look({ build: 'm', skin: 'miel', jersey: [248, 246, 240], shorts: or,
      shoe: [240, 200, 90], hair: 'crop', hairCol: [176, 132, 64], h: 1.86, gait: 'whip',
      bandeau: [240, 200, 90], ...corps(hermesGlb, 0.66, 0.98) }),
    // Le Roi Singe : armure d'or, cape rouge que les tubes ne portent pas, et
    // le cercle d'or sur le front.
    'Sun Wukong': look({ build: 'm', skin: 'ambre', jersey: [232, 182, 52], shorts: [190, 30, 30],
      shoe: [190, 30, 30], hair: 'crop', hairCol: [120, 70, 30], h: 1.70, gait: 'whip',
      bandeau: [240, 200, 80], ...corps(wukongGlb, 1.26, 1.30) }),
    // Anansi : les couleurs du kente, or, vert et rouge.
    'Anansi': look({ build: 'm', skin: 'ebene', jersey: [232, 172, 30], shorts: [20, 120, 60],
      shoe: [180, 30, 30], hair: 'shaved', h: 1.78, gait: 'sharp',
      poignet: { col: [180, 30, 30], cote: 1 }, ...corps(anansiGlb, 0.78, 0.82) }),
    // Inti : la tunique rouge des textiles andins, le soleil d'or imprime
    // dessus, et le bandeau d'or. Ni couronne ni disque sur le torse : le
    // medaillon soude au maillage faisait echouer l'auto-rig Mixamo (7/12).
    'Inti': look({ build: 'm', skin: 'bronze', jersey: [190, 36, 40], shorts: [176, 30, 36],
      shoe: [244, 192, 40], hair: 'crop', hairCol: [20, 16, 14], h: 1.84, gait: 'power',
      bandeau: [250, 210, 60], ...corps(intiGlb, 1.45, 1.31) }),
    // Un corps de lumiere, nu et violet d'un bout a l'autre, veine d'or : la
    // carnation n'est pas humaine, comme le vert du stade des Trois Soleils.
    // (`piedsNus` : un corps de lumiere ne porte pas de pointes)
    'Zénith': piedsNus(look({ build: 'm', skin: [118, 84, 206], jersey: [104, 70, 196], shorts: [92, 58, 180],
      shoe: [118, 84, 206], hair: 'shaved', h: 1.95, gait: 'whip',
      ...corps(zenithGlb, 1.03, 1.04) })),
  };
}

const CLE = (l: Lieu) => `legende-${l.cle}`;

/**
 * LE THEME D'UN LIEU : celui de son stade d'origine, vu comme le Champ-de-Mars.
 *
 * Le monument du lieu (decors.ts) se leve derriere la tribune, sur le ciel.
 * Or a l'angle ordinaire du jeu, le cadre s'arrete une quinzaine de metres
 * au-dela de la piste : en portrait, au depart, il ne montre pas un pixel de
 * ciel (constate a Londres le 06/10, Big Ben derriere une tribune). Le
 * Champ-de-Mars a resolu la meme question pour la Tour Eiffel, et c'est sa
 * recette qu'on reprend : la camera plus rasante (15 degres), une tribune
 * d'un seul gradin sans toit, et l'horizon pose a trois metres.
 *
 * Pas de `base` : les pieces de pelouse (decors-stades.js) sont rendues sous
 * l'angle ordinaire et glisseraient sous celui-ci.
 *
 * L'HEURE DU JOUR (l'auteur, 18/10 : « applique le systeme jour, apres-midi,
 * soir, nuit a tout le jeu ») : ces stades la suivent comme les autres
 * (heure-du-jour.js, herite du theme de base). Le monument, rendu en plein
 * soleil, passe par SprinterHeure.image en part `tour` : la nuit il est
 * eclaire, dore, comme la Tour Eiffel du Champ-de-Mars (decors.ts).
 */
// Ni platanes derriere la tribune (`feuillus`) : ils poussaient devant le
// monument, a Abuja une couronne d'arbre cachait Zuma Rock.
const TRIBUNE_BASSE = { gradins: 1, toiture: false, horizon: 2, angle: 15, feuillus: false };
// LE CIEL DES LIEUX DE JOUR. Sans l'heure du jour, les stades rouge et bleu
// gardent le bleu plat de leur theme (#4451a7), un ciel de crepuscule ; le
// monument, rendu sous un soleil franc, y paraissait colle. Un ciel de
// plein jour, et des nuages.
const CIEL_DE_JOUR = { skyTop: [62, 128, 204], skyBot: [164, 206, 238], clouds: true };
// (Deux gradins aux mondiaux bouchaient encore tout le ciel du portrait.)
// Des palmiers dans la pelouse, ou il en pousse au bord de la mer ou des
// avenues — pas derriere la tribune, ou ils cacheraient le monument.
const PALMIERS = {
  arbres: 'palmier', arbresDehors: false, palmTrunk: [206, 172, 132], palmLeaf: [20, 122, 100],
};
// L'OLYMPE DANS LES NUAGES (l'auteur, 07/10, images de reference : « je veux
// que le decor et la piste soient celestes », pas specialement pastel ; puis
// « retire le palmier », « accentue le cote celeste ») : un ciel qui passe du
// bleu de nuit a l'or, un sol de nuages sans brin d'herbe (`herbe: false`),
// une piste bleu nuit semee d'etoiles aux lignes d'or qui rayonnent (`neon`,
// decor-cosmos.js, et pisteCeleste dans decors.ts), une tribune de marbre et
// d'or. La cite celeste — tours de marbre a croissant, porte d'or, iles
// flottantes et leurs cascades — se dresse au loin sous des rais de lumiere.
const OLYMPE = {
  // au-dessus des nuages, l'Olympe a sa propre lumiere : pas d'heure du jour
  heure: false,
  skyTop: [26, 30, 92], skyBot: [255, 202, 136], clouds: false, tonte: false, herbe: false,
  grass: [232, 230, 246], grassEdge: [218, 214, 238],
  trackA: [30, 32, 90], trackB: [24, 26, 80],
  lane: [255, 214, 120], kerb: [255, 214, 120],
  neon: [255, 206, 104], neonExt: [255, 222, 150],
  tread: [248, 244, 240], riser: [226, 212, 206], roof: [242, 226, 204],
  barrier: [255, 226, 150],
  panels: [[255, 214, 120], [248, 244, 240], [236, 196, 100], [252, 238, 214]],
  crowdLo: [196, 168, 160], crowdHi: [255, 250, 242],
  accent: [255, 204, 96], dust: [252, 238, 224],
  arbres: null,
};
const THEME_DU_LIEU: Record<string, Record<string, unknown>> = {
  // LE DEPAYSEMENT (l'auteur, 07/10 ; voir CULTURE dans decors.ts) : les
  // panneaux qui ne portent pas le sponsor aux couleurs du pays, et une piste
  // de la couleur du lieu (« change la couleur de la piste pour quelque chose
  // qui va plus dans le decor » — au national et au mondial, elle restait la
  // rouge du jeu et le bleu des grands stades, comme le voulait le plan).
  kingston: { ...PALMIERS, panels: [[0, 155, 58], [254, 209, 0], [24, 24, 24]],      // l'or jamaicain
              trackA: [232, 182, 34], trackB: [220, 170, 26], lane: [0, 110, 54], kerb: [24, 24, 24] },
  izmir: { ...PALMIERS, panels: [[227, 10, 23], [250, 250, 250]],                      // le turquoise d'Iznik
           trackA: [34, 138, 150], trackB: [28, 126, 138], lane: [250, 250, 250], kerb: [250, 250, 250] },
  casablanca: { ...PALMIERS, panels: [[193, 39, 45], [0, 98, 51], [244, 238, 226]],   // le vert des zelliges
                trackA: [26, 112, 86], trackB: [22, 100, 76], lane: [250, 250, 250], kerb: [214, 172, 70] },
  barcelone: { ...PALMIERS, panels: [[252, 221, 9], [218, 18, 26]],                    // le bleu de la Mediterranee
               trackA: [36, 94, 168], trackB: [30, 84, 154], lane: [250, 250, 250], kerb: [250, 250, 250] },
  kyoto: { panels: [[200, 36, 36], [246, 242, 232], [30, 28, 30]],                     // la laque noire, le liseré vermillon
           trackA: [46, 42, 46], trackB: [40, 36, 40], lane: [250, 246, 236], kerb: [214, 60, 40] },
  abuja: { panels: [[0, 135, 81], [250, 250, 250]],                                    // la terre rouge (laterite)
           trackA: [168, 84, 44], trackB: [156, 76, 38], lane: [250, 250, 250], kerb: [250, 250, 250] },
  paris: { panels: [[0, 85, 164], [250, 250, 250], [239, 65, 53]],                     // la terre battue de Roland-Garros
           trackA: [200, 98, 54], trackB: [188, 88, 46], lane: [250, 250, 250], kerb: [250, 250, 250] },
  newyork: { panels: [[178, 34, 52], [250, 250, 250], [60, 59, 110]],                  // l'asphalte et ses lignes jaunes
             trackA: [58, 60, 66], trackB: [52, 54, 60], lane: [250, 206, 40], kerb: [250, 250, 250] },
  londres: { panels: [[200, 16, 46], [250, 250, 250], [1, 33, 105]],                   // le vert anglais
             trackA: [26, 82, 52], trackB: [22, 74, 46], lane: [250, 250, 250], kerb: [250, 250, 250] },
  // DION (25/12/2026) : l'orage sur la montagne des dieux. Un ciel presque noir qui s'ouvre sur un horizon de braise, une
  // piste de marbre noir aux lignes d'or, des panneaux rouge sang, des gradins bas en pierre. La montagne, les steles des
  // quatre dieux, les colonnes et les feux sont dans dion-3d.ts. Pas d'heure du jour : il y fait toujours nuit.
  dion: {
    heure: false, moment: 'nuit', stars: 0, clouds: false, tonte: false, tourbillons: false, pinceau: false, village: false,
    arbres: null, projecteurs: false, lointain: null, musique: null,
    skyTop: [10, 7, 20], skyBot: [92, 22, 26],
    grass: [44, 40, 42], grassEdge: [32, 28, 32],
    trackA: [40, 34, 42], trackB: [33, 28, 36], lane: [232, 188, 104], kerb: [168, 34, 40],
    tread: [112, 104, 104], riser: [78, 70, 74], roof: [58, 50, 56], barrier: [150, 120, 74],
    panels: [[150, 24, 32], [26, 20, 28], [196, 150, 72]],
    crowdLo: [34, 22, 28], crowdHi: [190, 150, 120],
    accent: [226, 60, 66], dust: [150, 110, 96],
  },
  karman: OLYMPE, 'karman-wukong': OLYMPE, 'karman-anansi': OLYMPE, 'karman-inti': OLYMPE,
  // L'APOTHEOSE (l'auteur, 07/10, image de reference, version retenue) : une
  // piste translucide dans une nebuleuse — pervenche, ses lignes en fins
  // traits blancs, ses bords luisant de rose et de bleu ; les etoiles et la
  // nebuleuse qu'on voit au travers sont versees par decors.ts
  // (pisteGalactique). Le vide autour est celui du stade cosmos, sans ses
  // planetes.
  apotheose: {
    astres: [],
    nebuleuses: [[236, 84, 196], [80, 150, 255], [255, 140, 64]],
    trackA: [108, 106, 206], trackB: [100, 98, 196],
    lane: [255, 255, 255], kerb: [255, 236, 255],
    neon: [255, 150, 232], neonExt: [140, 186, 255],
  },
  // LA PLAGE DE MENOLE. Elle part de la Riviera — la mer et ses vagues au
  // loin, les palmiers, le ciel franc — mais c'est une plage de village a
  // San-Pedro, pas une station : ni piscine, ni transats, ni immeubles, ni
  // haie taillee. Le sol est du sable, et la piste du sable tasse, ou
  // Kouassi court pieds nus.
  menole: {
    piscine: false, transats: false, immeubles: false, haie: false, avion: false,
    grass: [228, 204, 152], grassEdge: [210, 184, 130],
    trackA: [212, 176, 120], trackB: [198, 162, 108],
    lane: [255, 250, 236], kerb: [255, 250, 236],
  },
};

function themeDuLieu(l: Lieu): string {
  const A = (globalThis as any).SprinterApp;
  const T = A && A.THEMES;
  const base = T && T[l.theme];
  if (!base) return l.theme;
  const nom = CLE(l);
  const jour = l.theme === 'day' || l.theme === 'mondiaux' ? CIEL_DE_JOUR : {};
  if (!T[nom]) T[nom] = { ...base, ...TRIBUNE_BASSE, ...jour, ...(THEME_DU_LIEU[l.cle] || {}) };
  return nom;
}

const nomsAuxCouloirs = (l: Lieu) => [...l.plateau.slice(0, 3), l.boss, ...l.plateau.slice(3)];
/** Les chronos fixes d'un lieu, distance par distance : celui de son boss ; a Dion, ceux des sept. */
const ciblesDe = (l: Lieu, rang: number) => Object.fromEntries(EPREUVES.map(e =>
  [e, l.cle === DION.cle ? chronosReunis(l, e, rang) : { [l.boss]: DIFFICULTE[e][rang].boss }]));

/** Dion change d'affiche a chaque depart (legende.ts) : ses partants et leurs chronos se posent dans le stade deja inscrit. */
export function poserLesPartants(l: Lieu, rang: number): void {
  const K = (globalThis as any).SprinterCore, i = indexDuLieu(l);
  if (i >= 0) Object.assign(K.LEVELS[i], { names: nomsAuxCouloirs(l), cibles: ciblesDe(l, rang) });
}

/** L'entree d'un lieu dans la table des etapes du moteur. */
export function stadeDe(l: Lieu, rang: number): any {
  // LE BOSS AU COULOIR 5, juste a droite du joueur (couloir 4) : buildLevel
  // range les trois premiers noms aux couloirs 1 a 3 et les suivants a partir
  // du 5. C'est la place de Meba-Mickael Zeze et d'Aurel Manga dans leurs
  // defis — et celle pour laquelle leur entree a ete reglee (entrerEnBoss,
  // engine.ts : son chemin evite le couloir 6).
  const names = nomsAuxCouloirs(l);
  return {
    cle: CLE(l), name: l.nom, theme: l.theme,
    // la musique du lieu (musiques.ts), chargee a l'affiche ; sans elle, celle de l'etape
    musique: nomDeLaMusique(l.cle),
    pool: POOL_DU_LIEU[l.cle] || (rang >= 3 ? 'sprint' : 'divers'),
    horsSerie: true,
    // Ni ouvert ni choisissable : ces stades n'existent que pour la Legende,
    // et seulement sur le canal de test (on n'arrive ici que par lui). Sur ce
    // canal, `reserve` ne suffit pas a les cacher du choix du lieu en one shot
    // — c'est `legende` qui le fait (ModePanels.tsx). Pas `evenement` : il
    // retirerait aussi au joueur le skin qu'il porte (vestiaire.ts).
    ouvert: false, reserve: true, legende: true,
    foule: FOULE[rang],
    // son allure a elle, et donc ses chronos a elle (ALLURES)
    allures: ALLURES, horsClassement: true,
    // une distance de la Legende, un plateau et un chrono de boss (epreuve.ts) ; le moteur lit ceux de la course
    plateau: Object.fromEntries(EPREUVES.map(e => [e, DIFFICULTE[e][rang].plateau])),
    cibles: ciblesDe(l, rang),
    names,
  };
}

let inscrits = false;

/**
 * Inscrire les dix lieux dans LEVELS et leurs noms dans LEVEL_NAMES, une fois.
 * Sans effet hors du navigateur (harnais) : il n'y a pas de moteur a remplir.
 */
export function inscrireLesStades(): void {
  if (inscrits) return;
  const K = (globalThis as any).SprinterCore;
  const N = (globalThis as any).SprinterI18N;
  if (!K || !K.LEVELS) return;
  inscrits = true;
  for (const [pool, peaux] of Object.entries(CARNATIONS)) K.SKIN_POOL[pool] = peaux;
  Object.assign(K.VEDETTES, looksDesBoss(K.look, K.SKIN));
  ETAPES.forEach((e, rang) => {
    for (const l of e.lieux) {
      if (K.LEVELS.some((s: any) => s && s.cle === CLE(l))) continue;
      const idx = K.LEVELS.length;
      K.LEVELS.push({ ...stadeDe(l, rang), theme: themeDuLieu(l) });
      // Par l'index et non par push : LEVEL_NAMES suit LEVELS, mais rien ne
      // garantit qu'il en ait exactement la longueur sur ce canal.
      if (N && N.LEVEL_NAMES) N.LEVEL_NAMES[idx] = [l.nom, l.nom];
    }
  });
}

/** L'index du stade d'un lieu dans LEVELS, ou -1. */
export function indexDuLieu(l: Lieu): number {
  const K = (globalThis as any).SprinterCore;
  if (!K || !K.LEVELS) return -1;
  return K.LEVELS.findIndex((s: any) => s && s.cle === CLE(l));
}
