// L'interrupteur d'Halloween vit a part : la configuration du build le lit
// aussi (vite.config.ts), et elle ne sait pas lire ce fichier-ci.
import { HALLOWEEN_PUBLIC } from './halloween-ouverture.js';

// Sur quel canal tourne cette copie du jeu.
//
// Deux versions sont publiees a la meme adresse : le jeu, et une version de
// test ou tout est ouvert — duels, relais, championnats, course en direct — et
// qui recoit les nouveautes avant tout le monde.
//
// Le canal est fixe a la compilation, pas au chargement, et ce detail compte :
// `VITE_CANAL` est remplace par sa valeur litterale au moment du build, si bien
// que `EST_TEST` devient `false` en dur dans la version publique. Le bundler
// supprime alors tout ce qui en depend — les modes fermes ne sont pas caches,
// ils ne sont pas embarques. Un drapeau lu au chargement n'aurait pas cette
// propriete : le code voyagerait quand meme, lisible par qui l'ouvre.

// La forme compte : ecrit exactement ainsi, `import.meta.env.VITE_CANAL` est
// remplace par sa valeur litterale a la compilation, et la comparaison se
// replie en un simple `false` que le bundler peut suivre. Toute precaution
// autour — un `as any`, un `?.` — casse ce remplacement, la condition devient
// une expression evaluee au chargement, et tout le code des modes fermes se
// retrouve embarque en production. C'est arrive une fois : 37 Ko de WebRTC et
// d'enregistrement video partis dans le build public.
export const EST_TEST = import.meta.env.VITE_CANAL === 'test';
export const CANAL: 'production' | 'test' = EST_TEST ? 'test' : 'production';

/**
 * Ce build part-il dans l'enveloppe native, ou sur le site ?
 *
 * L'application installee se publie avec le jeu entier : les duels, le direct
 * et le championnat y sont ouverts, alors que le site les garde fermes jusqu'a
 * l'ouverture annoncee. C'est ce drapeau qui fait la difference, et lui seul —
 * voir DUELS_OUVERTS dans game/duels.
 *
 * A ne pas confondre avec `EST_NATIF` plus bas, et la difference est tout
 * l'interet : `EST_NATIF` interroge Capacitor au chargement, si bien que le
 * code des modes concernes voyagerait quand meme dans le bundle du site,
 * simplement inerte. Celui-ci est fixe a la compilation et se replie en `false`
 * en dur cote web, ou le bundler l'emporte avec tout ce qui en depend.
 *
 * Meme forme litterale que `VITE_CANAL` ci-dessus, et pour la meme raison : un
 * `as any` ou un `?.` casserait le remplacement, et les modes fermes
 * repartiraient dans le build public.
 */
export const EST_ENVELOPPE = import.meta.env.VITE_ENVELOPPE === 'native';

/**
 * Le raccourci RECOMMENCER, sur l'ecran d'arrivee du one shot.
 *
 * Ouvert a tout le monde : regarde tourner sur le canal de test, puis ouvert
 * a la version publique. Le drapeau vit ici plutot que dans game/reprise :
 * ce fichier-la ne contient que la regle, sans un seul import, pour que le
 * harnais puisse le charger seul et la verifier sans lancer une course. Y
 * glisser une dependance au canal casserait cela.
 */
export const RECOMMENCER_OUVERT = true;

/**
 * Le relais, la confrontation d'equipes, et les trois autres jeux.
 *
 * Meme histoire que RECOMMENCER : eprouves sur le canal de test, puis ouverts
 * a tout le monde. Le drapeau remplace `EST_TEST` aux trois endroits qui
 * portaient ces modes — le vestiaire, la piste, et le geste vers les mondes.
 *
 * La forme compte autant qu'avant : une constante en tete d'un `&&` permet au
 * bundler de suivre. A true, le code part dans le build ; a false, il en
 * sort entierement, comme le faisait `EST_TEST`.
 *
 * Le drapeau vit ici plutot que dans game/salle-relais parce que ce fichier
 * n'importe rien — App.tsx peut le lire sans faire entrer la salle de relais
 * dans le bundle du site, ce qui annulerait tout l'elagage.
 *
 * Le serveur, lui, ne distingue pas l'application du site : les deux se
 * presentent sur le canal de production. `/relay/*` est ouvert a qui fabrique
 * la requete, et c'est ce drapeau — cote client, a la compilation — qui decide
 * de qui VOIT le mode. Voir la note des trois portes dans worker/src/index.js.
 */
export const RELAIS_OUVERT = true;

/**
 * La flamme des series de victoires, a cote du nom dans les duels.
 *
 * Meme histoire que RECOMMENCER et le RELAIS : regardee tourner sur le canal
 * de test, puis ouverte a tout le monde. Le serveur comptait deja la serie de
 * TOUT LE MONDE pendant ce temps — c'etait le but : ouvrir se reduit a ce
 * `true`, et les series en cours s'allument des la premiere ouverture du
 * classement, au lieu de repartir de zero le jour de l'ouverture.
 *
 * Une reserve, et elle a coute les series d'avant le 15 septembre 2026 : le
 * recalcul du classement les reconstruit depuis l'historique DEPUIS ce
 * jour-la seulement. Avant, il refaisait les lignes sans elles, et chaque
 * passage remettait toutes les flammes a zero — voir recalculerClassement
 * dans worker/src/duels.js.
 *
 * La forme compte, comme pour les deux autres : une constante en tete d'un
 * `&&` permet au bundler de suivre. A true, la flamme part dans le build ; a
 * false, elle en sort entierement.
 */
export const SERIE_OUVERTE = true;

/**
 * Le coup de poussee : ce qui part du coureur quand il reussit son geste.
 *
 * L'onde au sol sous ses appuis et l'aura sur son buste — le halo — sur une
 * reaction parfaite au pistolet ; les memes, plus sa trainee, sur une
 * transition parfaite en sortie de poussee. Le tout le temps d'un tiers de
 * seconde, et deux gestes qui ne se ressemblent pas ne se signent pas de la
 * meme image. Il remplace les trainees de
 * vitesse qui barraient l'ecran des que le coureur passait les trois quarts
 * de son maximum : elles etaient la deux images sur trois, et des traits
 * blancs suspendus en l'air se lisaient comme du vent de face plutot que
 * comme de la vitesse.
 *
 * OUVERT A TOUT LE MONDE LE 19 SEPTEMBRE 2026, comme les nouveautes avant
 * lui. Il a commence la ou elles ont commence — sur le canal de test — le
 * temps de verifier ce qui ne se voit qu'en jouant : qu'il recompense bien
 * deux gestes et non un etat, et qu'une course ordinaire n'en allume aucun.
 *
 * Le drapeau reste, et ne vaut plus `EST_TEST` : le remettre a `false`
 * eteint le declenchement, et le coureur repart sans rien qui l'accompagne.
 * C'est la seule chose a faire si l'effet devait repartir.
 *
 * Le dessin, lui, part desormais dans les deux builds. Il vit dans
 * sprinter-app.js, qui seul connait la position du coureur, et ne s'allume
 * que si l'impulsion a ete armee ici : sans elle, `partPoussee()` rend zero
 * et rien ne se dessine. Ce drapeau ferme donc le declenchement, pas le
 * dessin — voir drawOndePoussee et drawPousseeTrail.
 */
export const POUSSEE_OUVERTE = true;

/**
 * LE STARTER : « a vos marques » au 3, « pret » au 1, et le coup au signal.
 *
 * Le depart reste partout le decompte de trois secondes — c'est la consigne,
 * et l'essai d'un starter qui tirait quand il voulait (entre trois et dix
 * secondes) s'est arrete la. Ce drapeau n'ajoute qu'un personnage CALE sur le
 * chiffre : sa voix, son geste, son coup de pistolet — le prof d'ecole, livre
 * a la main, a la competition scolaire ; le juge en blanc ensuite. Il ne se
 * voit et ne s'entend que sur le canal de test, le temps qu'on decide s'il a
 * sa place dans le jeu.
 *
 * La forme compte, comme partout dans ce fichier : `EST_TEST` se replie a la
 * compilation, donc ce drapeau vaut `false` en dur dans le build public et
 * tout ce qui en depend en sort — la voix de synthese comme le dessin du
 * starter.
 */
export const DEPART_STARTER = EST_TEST;

/**
 * LE CHAMPIONNAT DE FRANCE EN SALLE, 19 ET 20 DECEMBRE 2026 : OUVERT A TOUT LE MONDE.
 *
 * Le starter en 3D et ses ordres, la musique « Le Virage », le spectacle d'ouverture des series, la vue du coureur et
 * les plans du spectateur. Au seul Championnat de France (G.champFrance) : ailleurs, le depart reste le 3, 2, 1 et la
 * course garde ses plans. Un seul interrupteur : `EST_TEST` a la place de `true` referme tout d'un coup. Le serveur a
 * le sien, STARTER_PUBLIC (worker/src/salle-championnat.js) : les deux vont ensemble.
 */
export const CDF_OUVERT = EST_TEST || true;

/**
 * LE 3, 2, 1 ALEATOIRE (16/12/2026, l'auteur : « accentuer le jeu sur les faux departs »). En carriere (apres la
 * premiere course), en one shot et a la Legende, le 1 tient un temps tire au sort avant le GO : decompte-aleatoire.ts.
 * Le decompte garde son allure ; le starter reste au seul Championnat de France.
 *
 * REFERME PARTOUT LE 25/12/2026 (l'auteur : « remets le depart normal 3, 2, 1, comme au debut du jeu ») : une seconde
 * par chiffre, le GO une seconde apres le 1, dans le jeu public comme sur le canal de test. Le code reste, pour plus
 * tard : `true` le rouvre a tous, `EST_TEST` au seul canal de test.
 */
export const DECOMPTE_ALEATOIRE: boolean = false;

/**
 * L'ARÈNE DES DUELS (30/11/2026, « remplace DuelRanking par ArenaDuels partout, lance-le
 * dans test pour commencer »). Vraie partout ou s'ouvre le classement des duels — accueil,
 * fin de course, resultat d'un duel, direct, relais, Jumper — mais sur le canal de test
 * seulement. Ouverte au public le meme jour (« met-le pour le public ») : refermer tient en
 * un mot, `EST_TEST`. Voir screens/DuelRanking.tsx.
 */
export const ARENE_OUVERTE = true;

/**
 * HURDLERS SE JOUE. Le 100 m, le 110 m et le 400 m haies, dans l'enveloppe de
 * Sprinter (game/jeux.ts).
 *
 * OUVERT A TOUT LE MONDE LE 19 SEPTEMBRE 2026. Il a vecu deux jours sur le
 * canal de test, le temps d'eprouver ce qui manquait : le bareme du 110 m,
 * ecrit au pouce plutot que deduit des proportions de Sprinter, et le dernier
 * plateau du 400 m, qui se serait sinon joue a un cheveu du record du monde
 * (voir PLATEAUX dans game/haies).
 *
 * Le drapeau reste, et ne vaut plus `EST_TEST` : le remettre a `false` referme
 * le monde sur son accueil « bientot » sans rien deranger d'autre. C'est la
 * seule chose a faire si les haies devaient repartir.
 *
 * Le code des haies partait deja dans le build public : la table des courses
 * les connait, parce qu'une quinzaine d'ecrans lisent `RACES[cle].label` sans
 * garde et qu'un lien de defi ou un duel de haies ne doit pas les faire
 * tomber. Ce drapeau fermait le chemin, pas le moteur.
 */
export const HAIES_OUVERTES = true;

/**
 * LES DEFIS DES VEDETTES — Aurel Manga au 110 m haies, Meba-Mickael Zeze au
 * 100 et au 200 m —, et les skins qu'ils font gagner (game/vedettes.ts,
 * game/vestiaire.ts).
 *
 * Sur le canal de test d'abord, comme tout ce qui arrive : le temps de voir le
 * duel se jouer, et le skin courir.
 *
 * ET A TOUT LE MONDE A L'HEURE DU LANCEMENT (02/10) : le samedi 3 octobre
 * 2026, 21 h 30 a Paris, sans deploiement — l'heure de l'appareil, lue au
 * chargement (la valeur vit dans vite.config.ts). Un jeu deja ouvert a cette
 * minute le verra au rechargement suivant.
 *
 * CE N'EST DONC PLUS UN DRAPEAU QUI SE REPLIE A LA COMPILATION. Le code de
 * l'evenement — la banniere, la fiche, le vestiaire, l'ecran de fin, le
 * maillage en three.js — part dans le build public, en morceaux charges a la
 * demande : ils ne se telechargent qu'une fois l'evenement ouvert.
 *
 * CHAQUE DEFI A SA DATE (`lancement`, game/vedettes.ts) : depuis le 03/10,
 * Meba-Mickael Zeze ET Aurel Manga ont celle-ci. Leurs deux stades entrent
 * ensemble dans LEVELS (sprinter-app.js) : l'index d'un stade voyage avec les
 * courses, et il doit etre le meme sur les deux canaux.
 *
 * ET UNE FIN, SEPT JOURS APRES (03/10) : `DUREE_EVENEMENT_MS`, posee dans
 * vite.config.ts. Passe cette heure, l'evenement disparait pour le public —
 * banniere, fiche, stades — et ne vit plus que sur le canal de test.
 * Comme l'ouverture : l'heure de l'appareil, lue au chargement.
 *
 * SAUF LES SKINS GAGNES, QUI SE GARDENT A VIE (03/10, decide par l'auteur) :
 * `VEDETTES_LANCEES` reste vrai apres la fin. Il garde le dessin des vedettes,
 * l'habillage du coureur et le panneau SKINS, qui ne montre plus que ceux
 * qu'on a gagnes. Le skin n'est qu'une clef (game/vestiaire.ts) : son
 * apparence se relit dans le code a chaque course, et ses retouches a venir
 * arrivent donc chez ceux qui l'ont deja.
 */
declare const __LANCEMENT_DEFI_MEBA__: number;
// (hors de Vite, dans un harnais de tools/, la valeur n'existe pas : ferme)
export const LANCEMENT_DEFI_MEBA: number =
  typeof __LANCEMENT_DEFI_MEBA__ === 'number' ? __LANCEMENT_DEFI_MEBA__ : Infinity;
declare const __DUREE_EVENEMENT_MS__: number;
// (hors de Vite, une duree nulle : aucun evenement n'est jamais en cours)
export const DUREE_EVENEMENT_MS: number =
  typeof __DUREE_EVENEMENT_MS__ === 'number' ? __DUREE_EVENEMENT_MS__ : 0;
/** Un evenement ouvert a `lancement` est-il en cours : ouvert, et pas encore fini. */
export function evenementEnCours(lancement: number | undefined, maintenant = Date.now()): boolean {
  return lancement !== undefined && maintenant >= lancement
    && maintenant < lancement + DUREE_EVENEMENT_MS;
}
export const DEFI_VEDETTE_OUVERT = EST_TEST || evenementEnCours(LANCEMENT_DEFI_MEBA);
export const VEDETTES_LANCEES = EST_TEST || Date.now() >= LANCEMENT_DEFI_MEBA;

/**
 * LE DUEL DES MARQUES — Team adidas contre Team Nike (09/10/2026). Ouvert sur
 * le canal de test ; au public pendant DUREE_DUEL_MARQUES_MS a partir de
 * LANCEMENT_DUEL_MARQUES (vite.config.ts), nul tant qu'il n'est pas fixe.
 * Le serveur tient sa propre date (worker/src/marques.js) : les deux bougent
 * ensemble.
 */
declare const __LANCEMENT_DUEL_MARQUES__: number | null;
declare const __LANCEMENT_3D__: number;

/**
 * LA COURSE EN 3D A TOUT LE MONDE (29/10) : le vendredi 30 octobre 2026 a 21 h, a
 * l'heure de l'appareil (vite.config.ts, LANCEMENT_3D). Avant, le jeu public court
 * en 2D et ne montre pas le stade couvert Jesse Owens ; le canal de test a tout.
 * `?rendu=3d` la montre avant l'heure, `?rendu=2d` l'ote apres (GameCanvas.tsx).
 * (hors de Vite — un harnais de tools/ —, la valeur n'existe pas : fermee)
 */
export const TROIS_D_OUVERTE = EST_TEST || (typeof __LANCEMENT_3D__ === 'number' && Date.now() >= __LANCEMENT_3D__);
/** SALLE PAR DEFAUT (l'auteur, 07/11/2026) : l'interrupteur PLEIN AIR / SALLE part sur la salle pendant la
 *  saison en salle, et sur le plein air a partir du 1er mars 2027 (heure de l'appareil). */
export const lieuParDefaut = (): 'dehors' | 'salle' =>
  (TROIS_D_OUVERTE && Date.now() < new Date(2027, 2, 1).getTime() ? 'salle' : 'dehors');
// Un lien explicite reste prioritaire pour cette visite. Seul un choix dans
// les parametres est memorise, localement (independant du profil du joueur).
const CLE_RENDU = 'sprinter.rendu';
type Rendu = '2d' | '3d';
function renduInitial(): boolean {
  try {
    const lien = new URLSearchParams(location.search).get('rendu');
    if (lien === '2d' || lien === '3d') return lien === '3d';
  } catch { /* hors navigateur */ }
  try {
    const choix = localStorage.getItem(CLE_RENDU);
    if (choix === '2d' || choix === '3d') return choix === '3d';
  } catch { /* navigation privee */ }
  return TROIS_D_OUVERTE;
}

// Import vivant pour le moteur et le vestiaire, abonnement pour React et la toile.
export let RENDU_3D = renduInitial();
let secours = false;
export const renduCourant = () => secours ? 'secours' : RENDU_3D ? '3d' : '2d';
const abonnesRendu = new Set<() => void>();
export function suivreRendu(f: () => void) {
  abonnesRendu.add(f);
  return () => { abonnesRendu.delete(f); };
}
function appliquerRendu(troisD: boolean, repli: boolean) {
  if (troisD === RENDU_3D && secours === repli) return;
  RENDU_3D = troisD;
  secours = repli;
  for (const f of abonnesRendu) f();
}
export function choisirRendu(choix: Rendu) {
  try { localStorage.setItem(CLE_RENDU, choix); } catch { /* garde pour la session */ }
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('rendu')) {
      url.searchParams.set('rendu', choix);
      history.replaceState(history.state, '', url.href);
    }
  } catch { /* URL non modifiable dans certaines vues natives */ }
  appliquerRendu(choix === '3d', false);
}
/**
 * La scene 3D (course-3d.ts) est-elle chargee ? Elle arrive a part, apres l'ouverture ; GameCanvas le dit ici. Le saut en a
 * besoin : son sautoir ne se pose pas au meme endroit en 2D et en 3D (longueur-course.js, poserLaVue).
 */
export let SCENE_3D = false;
export function scene3DChargee() { SCENE_3D = true; }
// Un chargement interrompu ne doit ni annuler un choix plus recent ni
// remplacer la preference de l'appareil pour la prochaine visite.
export function repliEn2D() {
  if (RENDU_3D) appliquerRendu(false, true);
}

/**
 * MON VISAGE (22/12/2026) : la photo du joueur sur la tete de son coureur 3D (game/visage, MonVisage.tsx). Ce drapeau dit
 * seulement si le code est dans le paquet. QUI LE VOIT se decide a distance (game/interrupteurs.ts, visageOuvert) : personne,
 * les versions de test, ou tout le monde — change depuis le suivi, sans republier.
 * PAS DANS LES APPLIS DES MAGASINS : elles n'ont pas l'autorisation de l'appareil photo (Info.plist, AndroidManifest) ; sur
 * iPhone, la demander sans cette cle ferme l'application.
 */
export const VISAGE_PHOTO = !EST_ENVELOPPE;
export const LANCEMENT_DUEL_MARQUES: number =
  typeof __LANCEMENT_DUEL_MARQUES__ === 'number' ? __LANCEMENT_DUEL_MARQUES__ : Infinity;
declare const __DUREE_DUEL_MARQUES_MS__: number;
/** Six jours, pas la semaine des autres evenements (vite.config.ts). */
export const DUREE_DUEL_MARQUES_MS: number =
  typeof __DUREE_DUEL_MARQUES_MS__ === 'number' ? __DUREE_DUEL_MARQUES_MS__ : 0;
export const DUEL_MARQUES_OUVERT = EST_TEST || (Date.now() >= LANCEMENT_DUEL_MARQUES
  && Date.now() < LANCEMENT_DUEL_MARQUES + DUREE_DUEL_MARQUES_MS);

/**
 * NOEL 2026 — boules de neige et etoile du sapin (10/11/2026). Ouvert sur le
 * canal de test ; au public pendant DUREE_NOEL_MS a partir de LANCEMENT_NOEL
 * (vite.config.ts), ferme tant que la date n'est pas fixee. Le serveur tient
 * sa propre date (worker/src/noel.js, DEBUT_PROD) : les deux bougent ensemble.
 */
declare const __LANCEMENT_NOEL__: number | null;
declare const __DUREE_NOEL_MS__: number;
export const LANCEMENT_NOEL: number =
  typeof __LANCEMENT_NOEL__ === 'number' ? __LANCEMENT_NOEL__ : Infinity;
export const DUREE_NOEL_MS: number = typeof __DUREE_NOEL_MS__ === 'number' ? __DUREE_NOEL_MS__ : 0;
export const NOEL_OUVERT = EST_TEST || (Date.now() >= LANCEMENT_NOEL && Date.now() < LANCEMENT_NOEL + DUREE_NOEL_MS);
// (28/11, l'auteur : la bataille de boules de neige reste FERMEE pour de bon, la battle
// royale par equipes la remplace — LANCEMENT_NOEL reste nul. NOEL_OUVERT ne garde donc que
// le canal de test : le calendrier de l'Avent au Village de l'Etoile (Avent.tsx) y vit.)

/**
 * NOEL 2026 — LA BATTLE ROYALE PAR EQUIPES (NoelEquipes.tsx). Ouverte TOUTE SEULE au
 * public a l'ouverture du vote des chefs, le 7/12 a minuit a Paris, jusqu'au 1/1 (le
 * palmares reste une semaine) — l'auteur, 28/11 : « ouvre-le automatiquement le jour du
 * 7/12 comme prevu ». Lu a l'heure de l'appareil, comme la 3D ; le serveur tient la meme
 * date (worker/src/noel-equipes.js, CALENDRIER.vote et .ferme) et reste muet avant : une
 * montre avancee montre une banderole, pas un evenement. tools/noel-equipes-test.mjs
 * verifie que les deux dates sont egales.
 */
export const OUVERTURE_NOEL_EQUIPES = Date.parse('2026-12-07T00:00:00+01:00');
export const FERMETURE_NOEL_EQUIPES = Date.parse('2027-01-01T00:00:00+01:00');
export const NOEL_EQUIPES_OUVERT = EST_TEST
  || (Date.now() >= OUVERTURE_NOEL_EQUIPES && Date.now() < FERMETURE_NOEL_EQUIPES);

/**
 * L'APPEL DECLENCHE PAR LE JOUEUR — le prototype, etape 1.
 *
 * Ce que Hurdlers a de casse aujourd'hui tient en une phrase : le joueur ne
 * saute pas. haies-pas.js choisit le pied d'appel, recale la foulee dessus et
 * garde le meilleur des appuis a portee (viser()). La cadence reste le seul
 * levier, et un harnais lui interdit meme de mal payer — « un point entier de
 * cadence ne fait jamais perdre de chrono ». Le jeu se joue donc comme
 * Sprinter, avec des haies dessinees par-dessus.
 *
 * A true, c'est le joueur qui quitte le sol : une touche par jambe d'attaque,
 * au-dessus des paves, un seul appui par haie. Le reglage automatique de la
 * foulee disparait, les frappes en vol se paient, et une haie que l'on
 * n'attaque pas se percute.
 *
 * DRAPEAU SEPARE DE HAIES_OUVERTES, et c'est le but : les haies peuvent rester
 * ouvertes pendant qu'on retouche l'appel, et inversement. Les deux ont ete
 * ouverts le meme jour, le 19 septembre 2026 — ouvrir les haies sans rendre
 * l'appel au joueur aurait publie precisement la version decrite ci-dessus,
 * celle ou il ne saute pas.
 */
export const APPEL_JOUEUR = true;

/**
 * LE SAUT EN LONGUEUR — la premiere epreuve de Jumper.
 *
 * Jouable sur le canal de test, annonce « bientot » partout ailleurs. La forme
 * est celle du reste du fichier : `EST_TEST` se replie a la compilation, et
 * tout ce qui ne s'atteint que par `LONGUEUR_OUVERTE && ...` sort du build
 * public — l'ecran du concours, le jeu du saut, son rendu et le sable rendu
 * dans Blender, qui ne se charge qu'avec lui (voir Mondes.tsx, `lazy`).
 *
 * Ce qui reste en production, et qu'on assume : les crochets du moteur — une
 * posture imposee dans pose(), un pas, un appui et une camera que personne ne
 * pose. Ce sont des portes, pas le saut ; sans lui elles ne font rien.
 *
 * Pour ouvrir a tout le monde : `true` en dur, et rien d'autre a toucher.
 *
 * OUVERT A TOUT LE MONDE le 2 decembre 2026 (demande de l'auteur : « ouvrir
 * longueur + triple », pour que le ramene parte dans les applis). Le saut en
 * hauteur, lui, reste ferme : son ecran sort toujours du build public.
 */
export const LONGUEUR_OUVERTE = true;

/**
 * LE TRIPLE SAUT — la seconde epreuve de Jumper.
 *
 * Meme regime que le saut en longueur, et drapeau a part pour pouvoir ouvrir
 * l'une sans l'autre : jouable sur le canal de test, « bientot » partout
 * ailleurs. Il partage l'ecran du concours, le moteur et le sable de la
 * longueur (Mondes.tsx, `lazy`) ; ce qui lui appartient — triple.js et
 * triple-jeu.js — ne s'atteint que par lui, et sort du build public avec.
 *
 * Pour ouvrir a tout le monde : `true` en dur, et rien d'autre a toucher.
 *
 * OUVERT A TOUT LE MONDE le 2 decembre 2026, avec la longueur.
 */
export const TRIPLE_OUVERT = true;

/**
 * LE SAUT EN HAUTEUR — la troisieme epreuve de Jumper.
 *
 * Meme regime que les sauts horizontaux, et drapeau a part. Il a son ecran, son
 * jeu et son rendu (Hauteur.tsx, hauteur-*.js), charges a la demande derriere
 * `HAUTEUR_OUVERTE && ...` : ferme, ils sortent du build public avec lui.
 *
 * OUVERT A TOUT LE MONDE le 23 decembre 2026, avec la 3D de Jumper (l'auteur :
 * « on passe aussi les nouveautes qu'on a apportees dans Jumper »). Le serveur
 * a le sien : HAUTEUR_PUBLIQUE, worker/src/sauts.js. Pour refermer : `EST_TEST`.
 */
export const HAUTEUR_OUVERTE = true;

/**
 * LES GESTES DU SAUTEUR (sauts-gestes.js) : il demande le clap au public
 * avant de s'elancer, et celebre la prise de tete, son record personnel ou
 * le record du monde. Sur le canal de test d'abord (demande de l'auteur,
 * 08/12/2026) ; ailleurs, le saut reste tel qu'il etait.
 *
 * OUVERTS A TOUS le 09/12/2026 (l'auteur : « fais les 2 et 3 », la mascotte
 * reste pour plus tard).
 */
export const GESTES_SAUT_OUVERTS = true;

/**
 * LA REGLE DES RECORDS DU MONDE A JUMPER (l'auteur, 16/12/2026 : « sur Jumper
 * applique les memes regles que Sprinter en terme de records et
 * l'impossibilite de passer au-dessus des records du monde. On prend pour
 * reference les records du monde homme. Efface les precedents records
 * enregistres pour Jumper et repars sur une base propre »).
 *
 * Ce que le drapeau ouvre, tout ensemble :
 *  - personne ne saute plus loin ni plus haut que 8,95 m, 18,29 m et 2,45 m, et
 *    le saut parfait tombe sur le record (longueur-jeu.js, PLATEAU_RECORDS ;
 *    triple-jeu.js ; hauteur-jeu.js) ;
 *  - les records personnels d'avant ne se lisent plus (sauts-records.js,
 *    REGLE_SAUTS) : on repart de zero, sans toucher aux etapes debloquees ;
 *  - l'onglet RECORDS du Top 500 de Jumper : monde, continents, pays, stades.
 *
 * Ouverte a tout le monde le 16/12/2026, directement (l'auteur : « ouvre direct
 * au public »), avec PLAFOND_SAUTS_PUBLIC dans worker/src/sauts.js ;
 * sauts_records et sauts_duels ont ete vides en production au meme moment.
 */
export const SAUTS_RECORDS_DU_MONDE = true;

/**
 * JUMPER EST UN JEU — la ou au moins un saut est ouvert.
 *
 * Il prend alors l'enveloppe de Sprinter comme Hurdlers : son accueil avec les
 * memes menus, sa couleur, sa musique (jeux.ts, `jeuDuMonde`). Ailleurs, le
 * monde Jumper reste l'accueil qui annonce ses concours « bientot ».
 */
export const SAUTS_OUVERTS = LONGUEUR_OUVERTE || TRIPLE_OUVERT || HAUTEUR_OUVERTE;

/**
 * LA NUIT DU MOLOSSE — la competition d'Halloween, edition limitee.
 *
 * Treize nuits au cimetiere municipal, un chien demoniaque derriere soi, et un
 * chrono qui descend au lieu de monter. Voir game/halloween.ts.
 *
 * DEUX CHOSES SE FERMENT ICI, ET UNE SEULE COMPTE. Ce drapeau ferme LE MODE :
 * l'accueil ne le propose plus, aucune nuit ne se lance, et le code du molosse
 * comme celui des cinematiques sort du build — la forme est celle du reste du
 * fichier, une constante en tete d'un `&&`, et le bundler la suit.
 *
 * DEPUIS LE 10/12/2026, LE STADE SUIT LE MODE : le cimetiere municipal garde son index
 * dans LEVELS mais il est `reserve` (sprinter-core.js) — plus aucun choix de lieu ne le
 * propose hors canal de test.
 * (La banniere, elle, reste datee : game/edition.ts.)
 *
 * A false, le mode ne repart pas de zero pour autant : les nuits deja tenues
 * restent rangees sur l'appareil, et se retrouvent telles quelles a la
 * reouverture.
 *
 * IL VIT SUR LE CANAL DE TEST, comme toutes les nouveautes de ce jeu avant
 * lui — le relais, la poussee, les haies, la flamme des series. La forme
 * compte, et c'est celle du reste du fichier : `EST_TEST` se replie a la
 * compilation, donc ce drapeau vaut `false` EN DUR dans le build public et
 * tout ce qui en depend en sort — le molosse, les quatorze scenettes, les
 * treize nuits et le morceau de cinquante secondes.
 *
 * Ce qui reste en production, et qu'on assume : la definition du stade, qui
 * vit dans le moteur et voyage donc avec lui (voir le commentaire de la
 * boucle qui remplit LEVELS dans sprinter-app.js). Sept noms et huit chronos
 * font le voyage ; le lieu, lui, est inatteignable — aucune banniere ne le
 * propose et aucun ecran ne le lance.
 *
 * POUR OUVRIR A TOUT LE MONDE, NE RIEN TOUCHER ICI. L'interrupteur est
 * `HALLOWEEN_PUBLIC` (game/halloween-ouverture.js), le seul : il ouvre les
 * deux drapeaux de ce fichier ET les fichiers du mode dans le build
 * (vite.config.ts). « `true` en dur, et rien d'autre a toucher » etait faux :
 * il fallait aussi la fenetre de la banniere, la liste des fichiers retires du
 * build et le deploiement, et l'oubli d'un seul se voyait sans se signaler.
 */
export const HALLOWEEN_OUVERT = EST_TEST || HALLOWEEN_PUBLIC;

/**
 * L'EDITION LIMITEE D'HALLOWEEN 2026 — treize courses, une par jour.
 *
 * DRAPEAU SEPARE DE `HALLOWEEN_OUVERT`, et c'est le but. Le premier decide si
 * « La nuit du molosse » existe ; celui-ci decide si elle est servie SOUS LA
 * FORME D'UNE EDITION DATEE — un calendrier de treize cartes, une course par
 * jour du 19 au 31 octobre, l'heure prise au serveur.
 *
 * Le nom reste separe pour que l'ecran dise ce qu'il teste (le calendrier, pas
 * le mode) ; la valeur, elle, ne l'est plus — voir plus bas.
 *
 * LA SURPRISE, ET CE QU'ELLE A COUTE. Une edition limitee ne vaut
 * que par la surprise : treize noms de courses lisibles dans le paquet public
 * un mois avant, c'est l'edition eventee. On l'a deja paye une fois — le
 * morceau `Halloween-*.js` et sa musique de 708 Ko se telechargeaient depuis
 * le site public le 20 septembre — et les deux remedes sont en place :
 * `@__PURE__` sur les `lazy` (App.tsx) et le greffon de vite.config.ts pour
 * les assets. Ce qui est pose dans `public/`, en revanche, echappe a tout :
 * le decor de la ruelle y est, et il ne se telecharge plus qu'a la demande,
 * nuit par nuit (game/chargement.ts, prechargerLaNuit).
 *
 * Il suit le meme interrupteur que le mode (`HALLOWEEN_PUBLIC`) : publier le
 * mode sans son calendrier servirait les treize nuits d'un coup, le premier
 * soir. Les dates, elles, sont dans game/halloween-calendrier.ts, et c'est
 * l'heure du SERVEUR qui les ouvre — publier avant le 19 ne joue rien
 * d'avance.
 */
export const HALLOWEEN_2026_OUVERT = HALLOWEEN_OUVERT;

/**
 * LA CARRIERE LEGENDE — l'extension de fin de jeu (game/legende/).
 *
 * Six etapes comme la carriere classique, mais dans le monde : la plage de
 * Menole a San-Pedro, Kyoto, un national et un mondial tires au sort, la ligne
 * de Karman, l'apotheose. Une carte entre chaque course, un boss par plateau.
 * Elle ne s'ouvre qu'apres 10 carrieres classiques gagnees, toutes epreuves
 * confondues (game/legende/compte.ts).
 *
 * SUR LE CANAL DE TEST SEULEMENT, c'est la consigne de l'auteur (6 octobre
 * 2026). La forme est celle du reste du fichier : `EST_TEST` se replie a la
 * compilation, ce drapeau vaut `false` EN DUR dans le build public, et tout ce
 * qui ne s'atteint que par `LEGENDE_OUVERTE && ...` en sort — les ecrans, la
 * carte, la cinematique. Comme pour Halloween, ses decors ne vont PAS dans
 * `public/`, qui part tel quel dans les deux builds.
 *
 * CE QUI RESTE EN PRODUCTION, ET QU'ON ASSUME : le compte des carrieres
 * gagnees. Il tourne sur les deux canaux pour que, le jour de l'ouverture, les
 * carrieres courues d'ici la soient deja comptees — comme les series de duels,
 * que le serveur comptait pendant que la flamme restait eteinte.
 *
 * OUVERTE A TOUS DANS LA 1.0.45, site et applis (l'auteur, 25/12/2026 : « ajoute le mode legende »), apres 10 carrieres
 * classiques gagnees : la carriere classique se fissure, puis casse (screens/LegendeFissures.tsx). Les cartes animees du
 * choix de carriere restent dehors, a sa demande : le choix garde ses boutons simples (elles sont sur claude/applis-1.0.43).
 *
 * Ouvrir demande DEUX gestes, pas un : ce drapeau, et 'assets/legende/' hors de HORS_PRODUCTION dans vite.config.ts. Sans
 * le second, la Legende partait en production sans decors, sans vehicules et sans boss — chaque fichier remplace par un
 * module vide, sans une erreur (la lecon d'Halloween, 16/10). tools/legende-test.mjs verifie que les deux vont ensemble.
 * Refermer : `EST_TEST` ici, et 'assets/legende/' remis dans la liste.
 */
export const LEGENDE_OUVERTE = EST_TEST || true;

/**
 * LA CARRIERE D'ATHLETE (game/athlete/) : l'histoire d'un athlete, de la
 * competition scolaire aux mondiaux — famille, club, coach, entrainements du
 * lundi, du mercredi et du vendredi, argent, materiel. Troisieme carte de
 * l'onglet CARRIERE, a cote de la classique et de la Legende.
 *
 * Canal de test seulement, pour la raison de LEGENDE_OUVERTE : `EST_TEST`
 * se replie en `false` dans le build public et le mode n'y part pas. Ses
 * ecrans ne sont atteints que par des `lazy` derriere ce drapeau.
 */
export const CARRIERE_ATHLETE_OUVERTE = EST_TEST;

/**
 * LE TCHAT RAPIDE dans les salles de course : des phrases ecrites par le jeu,
 * envoyees par les joueurs (voir game/tchat-rapide.ts).
 *
 * Il commence la ou les nouveautes commencent — sur le canal de test — le
 * temps de voir ce qui ne se voit qu'en jouant : que les bulles ne cachent
 * rien d'utile, dans le salon, sur la piste et dans la tribune d'une serie.
 * Le serveur accepte deja les phrases des deux canaux : ouvrir a tout le
 * monde se reduit a ce `true`, sans redeployer le worker.
 */
export const TCHAT_RAPIDE_OUVERT = EST_TEST;

/**
 * LES TUTOS SIMPLES (l'auteur, 21 et 22/12/2026 : « recupere le premier systeme
 * de tuto du jeu […] dans toutes les disciplines »). Les paves s'allument tout
 * seuls, puis on rend la main (game/tuto-echelle.ts, screens/TutoEchelle.tsx).
 *
 * Canal de test le 22/12, ouvert a tous le 23 (l'auteur : « pousse sur main et
 * remplace le tuto actuel »). Les tutoriels sur la piste restent au bout de
 * l'ecran de fin (M'ENTRAINER SUR LA PISTE), et l'aide ecrite pour la perche.
 */
export const TUTOS_ECHELLE = true;

/**
 * LA REPONSE DU PERDANT au mot du vainqueur : une phrase choisie dans une
 * liste ecrite par le jeu (voir game/mot.ts, REPONSES).
 *
 * Ouverte a tout le monde le 3 octobre 2026, le worker deja en ligne : rien
 * de libre ne circule, seulement l'identifiant d'une phrase du jeu. La
 * refermer se reduit a remettre `EST_TEST`, sans redeployer le worker.
 */
export const REPONSE_PERDANT_OUVERTE = true;

/**
 * LA FETE DES RECORDS — des confettis pour un record personnel, des feux
 * d'artifice pour un record du monde.
 *
 * Elle devait s'ouvrir d'elle-meme le 5 septembre 2026 a 18 h de Paris, sans
 * remise en ligne : la date voyageait dans le paquet deja chez les joueurs,
 * pour qu'aucun humain n'ait a etre devant un clavier a l'heure dite. Cette
 * date est passee. Le drapeau est donc vrai en dur, et la fonction reste parce
 * que les ecrans l'appellent.
 */
export function feteDuRecordOuverte(): boolean {
  return true;
}

/**
 * Le jeu tourne-t-il dans l'enveloppe native, plutot que dans un navigateur ?
 *
 * On interroge le global pose par Capacitor sans rien importer de lui : le
 * build web ne doit pas embarquer une bibliotheque native dont il n'a que faire.
 *
 * Ce que cela change n'est pas cosmetique. Une application distribuee sur
 * l'App Store ne doit pas renvoyer ses joueurs vers un autre canal
 * d'installation — une banniere « ajoute le jeu a ton ecran d'accueil depuis
 * Safari » y est a la fois absurde et un motif de rejet.
 */
export const EST_NATIF: boolean = (() => {
  try {
    const c = (window as any).Capacitor;
    if (!c) return false;
    return typeof c.isNativePlatform === 'function' ? !!c.isNativePlatform() : !!c.isNative;
  } catch {
    return false;
  }
})();

const CLE = 'sprinter_acces_test';

/** Le code d'acces range dans ce navigateur, s'il y en a un. */
export function codeAcces(): string {
  if (!EST_TEST) return '';
  try { return localStorage.getItem(CLE) || ''; } catch { return ''; }
}

export function poserCode(code: string) {
  try { localStorage.setItem(CLE, code.trim().toUpperCase()); } catch { /* refuse */ }
}

export function oublierCode() {
  try { localStorage.removeItem(CLE); } catch { /* refuse */ }
}

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

/** Demande au serveur si ce code ouvre encore. */
export async function verifierCode(code: string): Promise<{ ok: boolean; nom?: string }> {
  try {
    const r = await fetch(`${API_BASE}/test/entrer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code.trim().toUpperCase() }),
    });
    if (!r.ok) return { ok: false };
    const d = await r.json();
    return { ok: !!d.ok, nom: d.nom };
  } catch {
    return { ok: false };
  }
}

/**
 * LIRE LE VRAI CLASSEMENT, depuis la version de test aussi : le spectacle d'ouverture dit combien de sprinteurs sont
 * classes sur 60 m, et la base de test n'en a qu'une poignee. Une LECTURE publique, sans en-tete ni corps (GET
 * seulement) : rien ne peut s'ecrire en production par ce chemin.
 */
let lecture: (chemin: string) => Promise<Response> = chemin => fetch(API_BASE + chemin);
export const lireEnPublic = (chemin: string) => lecture(chemin);

/**
 * Fait porter le code d'acces a toutes les requetes vers notre serveur.
 *
 * On enveloppe `fetch` une fois plutot que de toucher aux sept modules qui
 * parlent au serveur. Ce n'est pas de l'elegance, c'est de la surete : sept
 * endroits a modifier, c'est sept occasions d'en oublier un — et un module
 * oublie enverrait ses ecritures dans la base de production depuis la version
 * de test, ce qui est exactement l'accident qu'on cherche a rendre impossible.
 *
 * L'enveloppe ne s'installe que sur le canal de test, et n'ajoute l'en-tete
 * qu'aux requetes qui partent vers notre serveur.
 */
export function brancherAcces() {
  if (!EST_TEST) return;
  const brut = window.fetch.bind(window);
  lecture = chemin => brut(API_BASE + chemin, { method: 'GET' });
  window.fetch = ((entree: any, init?: RequestInit) => {
    const cible = typeof entree === 'string' ? entree
      : entree instanceof Request ? entree.url : String(entree?.url || entree);
    if (!cible.startsWith(API_BASE)) return brut(entree, init);

    // Demander son code n'exige pas d'en avoir un.
    if (cible.startsWith(API_BASE + '/test/')) return brut(entree, init);

    const code = codeAcces();
    // Sans code, on ne laisse rien partir. C'est le point le plus important de
    // ce fichier : une requete non marquee atterrirait dans la base de
    // production, et une partie jouee sur la version de test entrerait au vrai
    // classement. On prefere une erreur reseau a une pollution silencieuse.
    if (!code) {
      return Promise.resolve(new Response(
        JSON.stringify({ error: 'acces au canal de test requis' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      ));
    }

    const entetes = new Headers((init && init.headers) ||
      (entree instanceof Request ? entree.headers : undefined));
    entetes.set('X-Sprinter-Test', code);
    return brut(entree, { ...(init || {}), headers: entetes });
  }) as typeof window.fetch;
}

/**
 * Ajoute le code a une URL.
 *
 * Les WebSockets n'acceptent pas d'en-tetes depuis un navigateur : la salle en
 * direct et celle du relais passent donc leur code par la requete elle-meme.
 */
export function avecAcces(url: string): string {
  const code = codeAcces();
  if (!code) return url;
  return url + (url.includes('?') ? '&' : '?') + 'acces=' + encodeURIComponent(code);
}

/* ------------------------------------------------------------------ le signet
 *
 * La base de production est repliquee : une lecture part vers la copie la plus
 * proche du joueur au lieu de traverser jusqu'a Paris. Ce que cela coute, c'est
 * du retard — une copie peut avoir quelques centaines de millisecondes de
 * decalage sur la primaire.
 *
 * Ce retard ne se voit qu'a un endroit, et il s'y voit tres mal : le joueur
 * pose son chrono, ouvre le classement dans la seconde, et son temps n'y est
 * pas. Rien, a cet instant, ne distingue une copie en retard d'une course
 * perdue — et c'est la course perdue qu'il croira.
 *
 * Le serveur renvoie donc sur chaque reponse la position de lecture atteinte,
 * et il suffit de la lui representer pour qu'il choisisse une copie au moins
 * aussi a jour. C'est tout ce que fait ce qui suit : garder le dernier signet
 * recu, et le reposer sur chaque requete.
 *
 * On enveloppe `fetch` une fois, pour la raison que `brancherAcces` explique
 * plus haut : sept modules parlent au serveur, et sept endroits a modifier
 * seraient sept occasions d'en oublier un. La difference est que celle-ci
 * s'installe sur LES DEUX canaux — la production est justement celle qui est
 * repliquee.
 */
const CLE_SIGNET = 'sprinter.d1.signet';

let signet: string | null = (() => {
  try { return sessionStorage.getItem(CLE_SIGNET); } catch { return null; }
})();

export function brancherSignet() {
  const brut = window.fetch.bind(window);
  window.fetch = (async (entree: any, init?: RequestInit) => {
    const cible = typeof entree === 'string' ? entree
      : entree instanceof Request ? entree.url : String(entree?.url || entree);
    if (!cible.startsWith(API_BASE)) return brut(entree, init);

    let appel = () => brut(entree, init);
    if (signet) {
      const entetes = new Headers((init && init.headers) ||
        (entree instanceof Request ? entree.headers : undefined));
      entetes.set('X-D1-Bookmark', signet);
      appel = () => brut(entree, { ...(init || {}), headers: entetes });
    }

    const rep = await appel();

    // Un signet absent n'efface pas celui qu'on tient. Une reponse servie par
    // le cache du service worker, ou une route qui ne touche pas la base, n'en
    // porte pas — et lacher le signet a cette occasion ferait repartir la
    // requete suivante sans garantie, parfois juste apres une ecriture.
    const recu = rep.headers.get('X-D1-Bookmark');
    if (recu) {
      signet = recu;
      try { sessionStorage.setItem(CLE_SIGNET, recu); } catch { /* onglet prive */ }
    }
    return rep;
  }) as typeof window.fetch;
}

/**
 * LE RELAIS EN 2D, GARDE AU CANAL DE TEST (l'auteur, 14/11/2026 : « mets le relais 2D dans test »).
 * Le public court le relais en 3D ; le canal de test garde le dessin 2D a cote, au choix, pour
 * comparer. Hors canal de test, toujours faux : le choix n'existe pas.
 */
const CLE_RELAIS_2D = 'sprinter.relais.rendu';
export function relais2D(): boolean {
  if (!EST_TEST) return false;
  try { return localStorage.getItem(CLE_RELAIS_2D) === '2d'; } catch { return false; }
}
export function poserRelais2D(oui: boolean): void {
  try { localStorage.setItem(CLE_RELAIS_2D, oui ? '2d' : '3d'); } catch { /* sans memoire : 3D */ }
}

/**
 * L'adresse a partager. Dans l'application des magasins la page vit a
 * `localhost` : un lien fabrique sur `window.location` y est mort chez l'ami.
 */
export function adressePublique(
  ici: string = window.location.origin + window.location.pathname,
): string {
  if (!EST_ENVELOPPE && !EST_NATIF) return ici;
  return 'https://sprinter-game.com/' + (EST_TEST ? 'test/' : '');
}

/**
 * LE DUEL DE SAUT, CHACUN SON TOUR (l'auteur, 21/12/2026 : « il saute d'abord
 * avec ses fantomes et ensuite, toi, tu sautes pour essayer de battre son
 * fantome [...] comme un vrai concours en athletisme »).
 *
 * Le fantome de chaque essai de l'adversaire saute seul, puis on repond, essai
 * par essai. Ferme : le fantome part en meme temps que le joueur, comme avant.
 *
 * OUVERT A TOUT LE MONDE le 23/12/2026, avec la 3D de Jumper. Le serveur regle le
 * duel (points, serie, piece du vainqueur) : DUEL_SAUT_PUBLIC, worker/src/duel-sauts.js.
 */
export const DUEL_SAUT_ALTERNE = true;

/**
 * JUMPER, LES CORRECTIFS DU 19/12/2026 (l'auteur : « le saut en longueur doit
 * etre viable et fonctionnel » ; puis « mets les correctifs Jumper en test »).
 *
 * Ce que le drapeau ouvre :
 *  - un duel quitte en route se conclut avec les essais faits (Longueur.tsx) ;
 *  - un record ou un resultat de duel reste sans reseau est garde et renvoye
 *    (sauts-classement.ts, envois en attente) ;
 *  - les textes du mini-championnat du direct (qualifications, puis finale) ;
 *    la regle elle-meme est tenue par le serveur, sur le canal de test
 *    seulement (worker/src/concours-sauts.js, MINI_CHAMPIONNAT_PUBLIC).
 *
 * Pour l'ouvrir au public : `true` ici, et MINI_CHAMPIONNAT_PUBLIC = true.
 */
export const JUMPER_CORRECTIFS = true;   // (ouverts au public le 21/12/2026, avec MINI_CHAMPIONNAT_PUBLIC)

/**
 * LES BENBEDOLLARS DANS JUMPER (l'auteur, 21/12/2026 : « dans Jumper, il n'y a
 * pas de B$ [...] pour continuer, tu peux utiliser soit les B$, soit regarder
 * la publicite »).
 *
 * Ce que le drapeau ouvre :
 *  - l'ESSAI BONUS de la longueur et du triple : hors du podium, un saut de
 *    plus dans le meme concours, contre des B$ ou une pub (Longueur.tsx) ;
 *  - la reprise de l'etape perdue en hauteur, en carriere (Hauteur.tsx) ;
 *  - les B$ de chaque etape de carriere GAGNEE, et leur doublement au bout.
 *
 * Le serveur n'a rien a ouvrir : ce sont les routes /pieces de Sprinter.
 * OUVERTS A TOUT LE MONDE le 23/12/2026, avec la 3D de Jumper.
 */
export const JUMPER_BENBEDOLLARS = true;
