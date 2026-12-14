// LES SEIZE ATHLETES PRO (4/12/2026, l'auteur : « 16 athletes professionnels (8 hommes, 8 femmes) » generes par Meshy,
// avec « un typage strict (gender: "male" | "female") et une validation automatique empechant toute inversion entre un
// prenom masculin/feminin, son modele 3D, sa morphologie et ses animations »).
//
// Une fiche par athlete : qui il est (nom, genre, age, taille, specialite), a quoi il ressemble (gabarit, coiffure,
// couleurs de tenue) et ses fichiers (corps converti, clips). `validerAthletes` refuse toute fiche incoherente ; elle
// tourne au chargement du module (serveur de dev : erreur en console) et en ligne de commande :
//   node src/game/athlete/athletes-pro.ts         (sort en erreur si une fiche est fausse ; affiche les prompts Meshy)
//
// La couleur de peau n'est PAS donnee par la commande de l'auteur : elle reste `null` tant qu'il ne l'a pas choisie, et
// `promptsMeshy` refuse de produire un prompt sans elle (aucune peau devinee d'apres un nom).
// Ce fichier n'importe rien : Node le lit tel quel (types effaces), le jeu aussi.

export type Genre = 'male' | 'female';
export type IdMasculin = `ATH_M_0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
export type IdFeminin = `ATH_F_0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
export type Rgb = readonly [number, number, number];
/** Le gabarit, du plus fin au plus massif : il regle la morphologie demandee a Meshy et la foulee du jeu. */
export type Gabarit = 'filiforme' | 'longiligne' | 'athletique' | 'puissant';
export type Specialite = 'hauteur' | 'longueur' | 'triple' | 'perche' | 'haies' | 'relais' | '100m' | '200m' | '400m' | '400m-haies';

type Commun = {
  nom: string;
  /** Prenom seul : c'est lui que la validation compare au genre. */
  prenom: string;
  age: number | null;
  tailleCm: number;
  gabarit: Gabarit;
  specialites: readonly Specialite[];
  /** La morphologie, en anglais : elle va telle quelle dans le prompt Meshy. */
  morphologie: string;
  /** La coiffure, en anglais, detachee de la nuque (os de cheveux, tripo-vers-jeu.mjs --cheveux). */
  coiffure: string;
  /** Faut-il une chaine d'os de cheveux (queue, tresses, locks, meches longues) ? */
  cheveuxAnimes: boolean;
  tenue: { principale: Rgb; secondaire: Rgb; texte: string };
  /** sRGB 0-255. null : pas encore choisie par l'auteur. */
  peau: Rgb | null;
  /** La peau dite au prompt Meshy, en anglais (le mot « dark » y est interdit : il noircit tout l'albedo). */
  peauTexte?: string;
  /** L'age dit a Meshy, s'il differe de l'age du jeu (4/12 : le filtre de Meshy refuse une mineure en tenue moulante ;
   *  l'auteur : « 19 ans oui, si ado change de tenue, t-shirt ample par exemple », puis « ou t-shirt et short normal »). */
  agePrompt?: number;
  /** Le corps converti pour le jeu (public/modeles/premium/<corps>.glb), null tant qu'il n'existe pas. */
  corps: string | null;
  /** Les clips propres a ce corps (public/modeles/danses/<clips>.glb), null tant qu'ils n'existent pas. */
  clips: string | null;
  /** Sa foulee : la cle du profil releve dans GAITS (sprinter-core.js), a poser en `look.gait`. */
  foulee: Foulee;
};
/** LES FOULEES DES PRO (4/12, l'auteur : « calque sur la foulee d'Asafa Powell ; pour les femmes Carmelita Jeter, Allyson
 *  Felix ou Shelly-Ann Fraser-Pryce ; pour les hommes Bolt, Meba-Zeze, Yohan Blake, Asafa Powell, Noah Lyles et Marcell
 *  Jacobs »). Des noms de GESTE, jamais d'athlete (juridique/edition-danube.md) : canon = Meba-Zeze, powell = Powell
 *  (cle d'octobre), levier = Bolt, allonge = Lemaitre (ajoute le 4/12), pousse = Blake, virage = Lyles, bond = Jacobs, compact = Jeter, ample = Felix,
 *  frequence = Fraser-Pryce. Choix par gabarit et specialite. */
export type Foulee = 'canon' | 'powell' | 'levier' | 'allonge' | 'pousse' | 'virage' | 'bond' | 'compact' | 'ample' | 'frequence';
/** Les foulees deja relevees et dans GAITS ; les autres attendent leur video (gaitOf retombe sur `base`). */
export const FOULEES_RELEVEES: readonly Foulee[] = ['canon', 'powell', 'levier', 'allonge', 'ample', 'compact', 'virage'];
export type AthletePro =
  | (Commun & { id: IdMasculin; genre: 'male' })
  | (Commun & { id: IdFeminin; genre: 'female' });

export const ATHLETES_PRO: readonly AthletePro[] = [
  // (4/12, l'auteur, pour les 14 : « 7 couleurs de peau afro-americain et Afrique subsaharienne, les autres des couleurs
  // de peau et des traits d'Europe, du Maghreb, d'Asie etc. ; il faut que chaque joueur puisse choisir un personnage qui
  // lui correspond ». Afro : Lucas, Liam, Kofi, Diego, Soraia, Nia, Camila (sept teintes distinctes, de l'ebene au brun
  // dore) ; Europe : Matteo, Elena, Freja ; Maghreb : Ines ; monde arabe : Tariq ; Asie de l'Est : Kenji, Maya. Avec
  // Marcus et Chloe, 9 athletes noirs ou metisses sur 16.)
  { id: 'ATH_M_01', genre: 'male', nom: 'Lucas Moreau', prenom: 'Lucas', age: 17, tailleCm: 181, gabarit: 'filiforme', specialites: ['hauteur'],
    morphologie: 'very slender, light and long-limbed teenage high jumper, narrow shoulders, long lean legs',
    coiffure: 'medium-length soft two-strand twists, separate locks clearly detached from the neck', cheveuxAnimes: true,
    tenue: { principale: [0, 102, 255], secondaire: [255, 255, 255], texte: 'electric blue and bright white' }, peau: [139, 90, 60], peauTexte: 'Afro-Caribbean French heritage, West African facial features, medium warm brown', corps: 'pro-lucas', clips: null, foulee: 'canon' },
  { id: 'ATH_M_02', genre: 'male', nom: 'Kenji Takahashi', prenom: 'Kenji', age: 18, tailleCm: 176, gabarit: 'filiforme', specialites: ['relais', 'haies'],
    morphologie: 'lean, wiry and reactive young sprinter-hurdler, dry defined muscles',
    coiffure: 'dynamic short locks held back by a sports headband', cheveuxAnimes: false,
    tenue: { principale: [255, 111, 97], secondaire: [200, 205, 212], texte: 'coral red and silver' }, peau: [233, 196, 160], peauTexte: 'Japanese heritage, East Asian facial features, light warm beige', corps: 'pro-kenji', clips: null, foulee: 'canon' },
  { id: 'ATH_M_03', genre: 'male', nom: 'Matteo Conti', prenom: 'Matteo', age: null, tailleCm: 188, gabarit: 'longiligne', specialites: ['longueur'],
    morphologie: 'tall long-limbed professional long jumper, long chiselled legs',
    coiffure: 'short soft curls', cheveuxAnimes: false,
    tenue: { principale: [0, 150, 255], secondaire: [240, 210, 110], texte: 'azure blue and light gold racing suit' }, peau: [214, 170, 130], peauTexte: 'Southern Italian Mediterranean heritage, European facial features, light olive', corps: 'pro-matteo', clips: null, foulee: 'levier' },
  { id: 'ATH_M_04', genre: 'male', nom: 'Tariq Al-Mansoor', prenom: 'Tariq', age: null, tailleCm: 185, gabarit: 'athletique', specialites: ['400m', '400m-haies'],
    morphologie: 'professional 400m hurdler, dry lean muscular build, strong core',
    coiffure: 'clean skin fade haircut', cheveuxAnimes: false,
    tenue: { principale: [0, 200, 120], secondaire: [255, 250, 235], texte: 'bright emerald green and ivory' }, peau: [190, 140, 100], peauTexte: 'Arab Middle Eastern heritage, Arab facial features, warm olive tan', corps: 'pro-tariq', clips: null, foulee: 'allonge' },
  { id: 'ATH_M_05', genre: 'male', nom: "Liam O'Connor", prenom: 'Liam', age: null, tailleCm: 184, gabarit: 'athletique', specialites: ['triple', 'perche'],
    morphologie: 'toned agile explosive all-round jumper (triple jump, pole vault)',
    coiffure: 'medium-length swept curly hair, separate curls clearly detached from the neck', cheveuxAnimes: true,
    tenue: { principale: [255, 140, 0], secondaire: [255, 255, 255], texte: 'solar orange and white' }, peau: [110, 70, 48], peauTexte: 'African-American heritage, Black facial features, medium-deep cocoa brown', corps: 'pro-liam', clips: null, foulee: 'bond' },
  { id: 'ATH_M_06', genre: 'male', nom: 'Marcus Vance', prenom: 'Marcus', age: null, tailleCm: 189, gabarit: 'puissant', specialites: ['100m'],
    morphologie: 'olympic 100m sprinter, broad shoulders, explosive quadriceps and glutes, powerful but supple, never stiff',
    coiffure: 'short articulated dreadlocks, separate locks clearly detached from the neck', cheveuxAnimes: true,
    tenue: { principale: [230, 255, 0], secondaire: [229, 228, 226], texte: 'neon yellow and platinum racing suit' },
    // (4/12, l'auteur : « Noir »)
    peau: [86, 56, 40], peauTexte: 'Black African heritage, deep rich ebony brown', corps: 'pro-marcus', clips: null, foulee: 'pousse' },
  { id: 'ATH_M_07', genre: 'male', nom: 'Kofi Mensah', prenom: 'Kofi', age: null, tailleCm: 183, gabarit: 'puissant', specialites: ['100m', '200m'],
    morphologie: 'olympic power sprinter, compact low centre of gravity, sculpted muscles',
    coiffure: 'sport braids with free tips, detached from the neck', cheveuxAnimes: true,
    tenue: { principale: [255, 196, 0], secondaire: [255, 255, 255], texte: 'bright gold and pure white' }, peau: [70, 45, 32], peauTexte: 'Ghanaian West African heritage, West African facial features, deep rich ebony', corps: 'pro-kofi', clips: null, foulee: 'powell' },
  { id: 'ATH_M_08', genre: 'male', nom: 'Diego Vargas', prenom: 'Diego', age: null, tailleCm: 186, gabarit: 'puissant', specialites: ['200m'],
    morphologie: 'olympic 200m sprinter, athletic V-shaped torso, powerful legs',
    coiffure: 'dynamic textured short haircut', cheveuxAnimes: false,
    tenue: { principale: [0, 220, 210], secondaire: [240, 255, 60], texte: 'vivid turquoise and lemon' }, peau: [125, 82, 55], peauTexte: 'Afro-Colombian heritage, Afro-Latino facial features, warm chestnut brown', corps: 'pro-diego', clips: null, foulee: 'virage' },

  { id: 'ATH_F_01', genre: 'female', nom: 'Chloé Laurent', prenom: 'Chloé', age: 17, tailleCm: 175, gabarit: 'filiforme', specialites: ['hauteur'],
    morphologie: 'slender airy long-limbed teenage high jumper',
    coiffure: 'high ponytail hanging free, clearly detached from the neck and shoulders', cheveuxAnimes: true,
    tenue: { principale: [255, 110, 130], secondaire: [255, 255, 255], texte: 'bright coral pink and white' },
    // (4/12, l'auteur : « noir métisse »)
    peau: [158, 108, 76], peauTexte: 'mixed-race Black heritage, warm caramel brown', agePrompt: 19, corps: 'pro-chloe', clips: null, foulee: 'ample' },
  { id: 'ATH_F_02', genre: 'female', nom: 'Soraia Mendes', prenom: 'Soraia', age: 18, tailleCm: 172, gabarit: 'filiforme', specialites: ['triple', '200m'],
    morphologie: 'slim, lean and fast young prodigy (triple jump, 200m)',
    coiffure: 'medium-length braids hanging free, detached from the neck', cheveuxAnimes: true,
    tenue: { principale: [255, 210, 0], secondaire: [120, 200, 255], texte: 'solar yellow and sky blue' }, peau: [170, 118, 82], peauTexte: 'Cape Verdean African heritage, West African facial features, light golden brown', corps: 'pro-soraia', clips: null, foulee: 'ample' },
  { id: 'ATH_F_03', genre: 'female', nom: 'Elena Rostova', prenom: 'Elena', age: null, tailleCm: 183, gabarit: 'longiligne', specialites: ['longueur', 'hauteur'],
    morphologie: 'tall long-limbed olympic jumper, long toned sculpted legs',
    coiffure: 'one long braid hanging down the back, detached from the neck', cheveuxAnimes: true,
    tenue: { principale: [250, 248, 240], secondaire: [180, 140, 255], texte: 'pearl white and vivid lavender' }, peau: [240, 214, 196], peauTexte: 'Eastern European Slavic heritage, European facial features, fair porcelain', corps: 'pro-elena', clips: null, foulee: 'ample' },
  { id: 'ATH_F_04', genre: 'female', nom: 'Maya Lin', prenom: 'Maya', age: null, tailleCm: 174, gabarit: 'athletique', specialites: ['haies', '100m'],
    morphologie: 'professional 100m hurdler, fine explosive muscles',
    coiffure: 'short tapered bob, ends clear of the neck', cheveuxAnimes: false,
    tenue: { principale: [227, 38, 54], secondaire: [240, 200, 80], texte: 'bright vermilion red and gold' }, peau: [236, 200, 165], peauTexte: 'Chinese heritage, East Asian facial features, light golden ivory', corps: 'pro-maya', clips: null, foulee: 'frequence' },
  { id: 'ATH_F_05', genre: 'female', nom: 'Inès Benali', prenom: 'Inès', age: null, tailleCm: 177, gabarit: 'athletique', specialites: ['400m'],
    morphologie: 'professional 400m sprinter, balanced athletic and slender build',
    coiffure: 'high tied curls (puff)', cheveuxAnimes: false,
    tenue: { principale: [60, 230, 170], secondaire: [255, 255, 255], texte: 'vivid mint green and white' }, peau: [205, 160, 120], peauTexte: 'North African Maghrebi heritage, Maghrebi facial features, warm light tan', corps: 'pro-ines', clips: null, foulee: 'ample' },
  { id: 'ATH_F_06', genre: 'female', nom: 'Nia Robinson', prenom: 'Nia', age: null, tailleCm: 173, gabarit: 'puissant', specialites: ['100m'],
    morphologie: 'olympic 100m sprinter, explosive thigh and shoulder muscles',
    coiffure: 'long flowing braids with copper highlights, hanging free from the neck', cheveuxAnimes: true,
    tenue: { principale: [247, 231, 206], secondaire: [255, 127, 80], texte: 'champagne gold and coral racing suit' }, peau: [92, 58, 40], peauTexte: 'African-American heritage, Black facial features, deep chocolate brown', corps: 'pro-nia', clips: null, foulee: 'compact' },
  { id: 'ATH_F_07', genre: 'female', nom: 'Camila Silva', prenom: 'Camila', age: null, tailleCm: 176, gabarit: 'puissant', specialites: ['200m'],
    morphologie: 'olympic 200m sprinter, powerful toned explosive build',
    coiffure: 'high wavy ponytail hanging free, detached from the neck', cheveuxAnimes: true,
    tenue: { principale: [180, 255, 0], secondaire: [255, 230, 0], texte: 'bright lime green and vivid yellow' }, peau: [140, 92, 62], peauTexte: 'Afro-Brazilian heritage, Black facial features, rich bronze brown', corps: 'pro-camila', clips: null, foulee: 'compact' },
  { id: 'ATH_F_08', genre: 'female', nom: 'Freja Lindqvist', prenom: 'Freja', age: null, tailleCm: 180, gabarit: 'puissant', specialites: ['100m', 'longueur'],
    morphologie: 'olympic sprinter-jumper, complete athletic power',
    coiffure: 'two sport braids hanging free, detached from the neck', cheveuxAnimes: true,
    tenue: { principale: [150, 215, 255], secondaire: [200, 205, 212], texte: 'bright glacier blue and silver' }, peau: [245, 222, 208], peauTexte: 'Swedish Nordic heritage, Scandinavian facial features, very fair rosy', corps: 'pro-freja', clips: null, foulee: 'frequence' },
];

// Les prenoms connus de chaque genre : la validation refuse un prenom absent des deux listes (a ajouter ici, sciemment)
// et un prenom range du mauvais cote.
const PRENOMS: Record<Genre, readonly string[]> = {
  male: ['Lucas', 'Kenji', 'Matteo', 'Tariq', 'Liam', 'Marcus', 'Kofi', 'Diego'],
  female: ['Chloé', 'Soraia', 'Elena', 'Maya', 'Inès', 'Nia', 'Camila', 'Freja'],
};

/** Les erreurs de coherence du roster (vide : tout va bien). */
export function validerAthletes(liste: readonly AthletePro[] = ATHLETES_PRO): string[] {
  const err: string[] = [];
  const vus = new Set<string>(), corpsVus = new Map<string, string>();
  for (const a of liste) {
    const ou = `${a.id} (${a.nom})`;
    if (vus.has(a.id)) err.push(`${ou} : identifiant en double`);
    vus.add(a.id);
    const prefixe = a.genre === 'male' ? 'ATH_M_' : 'ATH_F_';
    if (!a.id.startsWith(prefixe)) err.push(`${ou} : identifiant ${a.id} incompatible avec le genre ${a.genre}`);
    if (!a.nom.startsWith(a.prenom + ' ')) err.push(`${ou} : le prenom ${a.prenom} n'ouvre pas le nom`);
    const autre: Genre = a.genre === 'male' ? 'female' : 'male';
    if (PRENOMS[autre].includes(a.prenom)) err.push(`${ou} : ${a.prenom} est un prenom ${autre === 'male' ? 'masculin' : 'feminin'}`);
    else if (!PRENOMS[a.genre].includes(a.prenom)) err.push(`${ou} : prenom ${a.prenom} inconnu (a ajouter a PRENOMS.${a.genre})`);
    // le fichier du corps porte le genre : ath_m_* pour un homme, ath_f_* pour une femme — jamais un corps de l'autre
    if (a.corps) {
      // (4/12 : les corps Meshy du pilote s'appellent pro-<prenom> — corps.ts, ?pro= — ; ils doivent porter CE prenom)
      const propre = 'pro-' + a.prenom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      if (a.corps.startsWith('pro-') ? a.corps !== propre : !a.corps.startsWith(a.genre === 'male' ? 'ath_m_' : 'ath_f_'))
        err.push(`${ou} : corps ${a.corps} qui n'est pas le sien (attendu ${propre} ou ${a.genre === 'male' ? 'ath_m_' : 'ath_f_'}*)`);
      if (corpsVus.has(a.corps)) err.push(`${ou} : corps ${a.corps} deja pris par ${corpsVus.get(a.corps)}`);
      corpsVus.set(a.corps, a.id);
    }
    if (a.clips && !a.clips.startsWith(a.corps || '\u0000')) err.push(`${ou} : clips ${a.clips} faits pour un autre corps que ${a.corps}`);
    if (!(a.tailleCm >= 150 && a.tailleCm <= 210)) err.push(`${ou} : taille ${a.tailleCm} cm improbable`);
    if (a.age !== null && !(a.age >= 16 && a.age <= 45)) err.push(`${ou} : age ${a.age} hors de l'athletisme pro`);
    if (a.peau && a.peau.some((x) => !(x >= 0 && x <= 255))) err.push(`${ou} : peau hors 0-255`);
  }
  for (const g of ['male', 'female'] as const) {
    const n = liste.filter((a) => a.genre === g).length;
    if (liste === ATHLETES_PRO && n !== 8) err.push(`${n} athletes ${g} au lieu de 8`);
  }
  return err;
}

/** L'athlete d'un identifiant (undefined s'il n'existe pas). */
export const athletePro = (id: string) => ATHLETES_PRO.find((a) => a.id === id);
/** Le genre du jeu (`look.build`) d'un athlete : 'm' ou 'f'. */
export const buildDe = (a: AthletePro): 'm' | 'f' => (a.genre === 'male' ? 'm' : 'f');

// LE PROMPT MESHY (etape 2 de la commande de l'auteur) : pose A stricte, cinq doigts ouverts, tenue ajustee avec pointes,
// cheveux detaches, albedo clair sans ombres cuites. Les mots qui brulent du noir dans l'albedo sont interdits.
export const LUMIERE_MESHY = 'bright neutral studio albedo, unlit diffuse base color, zero baked shadows, zero dark ambient occlusion, '
  + 'vibrant high-contrast olympic sportswear colors, radiant healthy skin luminosity, clean PBR roughness and metallic maps';
export const MOTS_INTERDITS = ['dark', 'moody', 'dramatic', 'gritty', 'shadow', 'noir', 'grim', 'night'];
const POSE = 'strict symmetrical A-pose, arms at 45 degrees away from the torso, legs 15 degrees apart, thighs not touching, '
  + 'five fingers open and separated on each hand, feet flat pointing forward, head straight';

/** La limite d'un prompt Meshy (caracteres) : au-dela, il est refuse ou tronque. */
export const LONGUEUR_MAX_MESHY = 600;
/**
 * Les deux prompts Meshy d'un athlete : `forme` (le modele : qui, coiffure, tenue, pose) et `texture` (l'albedo clair,
 * les couleurs). Jette si sa peau n'est pas choisie, si un mot interdit s'y glisse ou si un prompt depasse la limite.
 */
export function promptsMeshy(a: AthletePro, peauTexte?: string): { forme: string; texture: string } {
  if (!a.peau && !peauTexte) throw new Error(`${a.id} : couleur de peau non choisie (a demander a l'auteur)`);
  const dite = peauTexte ?? a.peauTexte;
  if (!dite) throw new Error(`${a.id} : peau sans texte pour le prompt (peauTexte)`);
  const peau = `${dite} skin`;
  // UN MINEUR (age dit a Meshy < 18) porte un t-shirt et un short normaux (l'auteur, 4/12 : « t-shirt ample » puis « ou
  // t-shirt et short normal pour ado » ; normal plutot qu'ample : un tissu flottant se rigge mal) ; un adulte, la tenue ajustee. Un age de prompt adulte retire « teenage » de la morphologie.
  const age = a.agePrompt ?? a.age, mineur = age !== null && age < 18;
  const morpho = mineur ? a.morphologie : a.morphologie.replace(/\bteenage\s+/i, '');
  const tenue = mineur ? 'regular-fit short-sleeved athletic t-shirt, regular running shorts, track spikes'
    : 'tight olympic athletics kit, compression shorts, track spikes, no loose fabric';
  const forme = [`${a.genre} track and field athlete${age ? `, ${age} years old` : ''}, ${(a.tailleCm / 100).toFixed(2)} m, ${morpho}`,
    peau, `hair: ${a.coiffure}`, tenue, POSE]
    .filter(Boolean).join('. ');
  const texture = [`${a.tenue.texte} ${mineur ? 't-shirt and running shorts' : 'olympic athletics kit'}`, peau, LUMIERE_MESHY].filter(Boolean).join(', ');
  // (LUMIERE_MESHY dit « zero baked shadows » : le mot y est voulu ; seul le reste est controle)
  for (const [nom, p] of [['forme', forme], ['texture', texture]] as const) {
    const reste = p.replace(LUMIERE_MESHY, '').toLowerCase();
    const mauvais = MOTS_INTERDITS.filter((m) => new RegExp(`\\b${m}`).test(reste));
    if (mauvais.length) throw new Error(`${a.id} : mots interdits dans le prompt ${nom} : ${mauvais.join(', ')}`);
    if (p.length > LONGUEUR_MAX_MESHY) throw new Error(`${a.id} : prompt ${nom} de ${p.length} caracteres (max ${LONGUEUR_MAX_MESHY})`);
  }
  return { forme, texture };
}

// au chargement : une fiche fausse se voit tout de suite (jeu : console ; ligne de commande : code de sortie)
const ERREURS = validerAthletes();
if (ERREURS.length) console.error('athletes-pro : ' + ERREURS.join(' | '));
const enLigne = typeof process !== 'undefined' && (process as any).argv?.[1]?.endsWith('athletes-pro.ts');
if (enLigne) {
  if (ERREURS.length) (process as any).exit(1);
  console.log(`${ATHLETES_PRO.length} athletes, aucune incoherence.`);
  for (const a of ATHLETES_PRO) {
    let p: string; try { const x = promptsMeshy(a); p = `\n  forme (${x.forme.length}) : ${x.forme}\n  texture (${x.texture.length}) : ${x.texture}`; } catch (e) { p = '(' + (e as Error).message + ')'; }
    console.log(`\n${a.id} ${a.nom} [${a.genre}] : ${p}`);
  }
}
