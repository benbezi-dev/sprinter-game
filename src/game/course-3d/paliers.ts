// LA COURSE EN VRAIE 3D — les paliers de qualite et la cadence mesuree (decoupe de course-3d.ts, 11/11/2026).

import { Q, OMBRES } from './reglages';
import { gpuDeLAppareil, gpuHautDeGamme } from './gpu';
import { renderer, soleil, dimensionner, toile } from './scene';
import { TELEPHONE } from './telephone';
import { PETITE_MEMOIRE } from './memoire-appareil';
import { EchelleAdaptative } from '../echelle-adaptative';
import { qualiteDuJoueur, suivreQualite } from '../qualite';

// LES PALIERS DE QUALITE (23/10 : « ca rame beaucoup, ca manque de fluidite sur mon Galaxy
// Flip »). 3 = l'ULTRA (jusqu'a 3 pixels par point, ombres 2048 adoucies, pieces et boss
// pleins) ; 2 = deux pixels par point, ombres 1024, pieces et boss legers ; 1 = un pixel et
// demi, ombres 512 ; 0 = un pixel, sans ombres. Un ordinateur part en ULTRA, un telephone au
// palier 2 ; puis la cadence decide : deux secondes et demie sous 45 images/s et l'on
// descend d'un palier, et l'appareil s'en souvient pour la fois suivante.
// ?qualite=ultra force l'ULTRA, ?qualite=plein le palier 2.
// SUR ORDINATEUR (10/12, « la version PC ») : une course lente fait d'abord baisser la densite de pixels, par
// quarts de point, jusqu'au plancher du palier inferieur ; le palier ne descend qu'une fois ce plancher atteint.
// Dix secondes fluides la remontent d'un quart, jusqu'a celle du palier, avant qu'un palier de plus ne soit
// tente. Une image plus lente que 20 ms (sous 50 images/s) est lente, meme sur un ecran a 144 Hz. Au palier 3,
// un PC a GPU dedie a des ombres de 4096 (tailleDOmbre). Le telephone garde l'algorithme d'avant.
// v3 (24/10) : les paliers retenus sous l'ancien seuil (45 images/s) repartent de zero
// v4 (10/11) : ceux retenus sous la regle trop prompte du 10/11 (seuil a 22 ms, presentation
// jugee, un pixel par point) aussi — « on perd enormement en qualite », l'auteur, video du Flip
const PALIER_CLE = 'sprinter_palier3d-v4';
const palierRetenu = (() => { try { const v = localStorage.getItem(PALIER_CLE); return v == null ? null : Math.max(0, Math.min(3, +v | 0)); } catch { return null; } })();
const QUALITE = Q.get('qualite');
// ?palier=0..3 : un palier fixe, sans adaptation (pour mesurer)
const PALIER_FORCE = Q.get('palier');
// L'ULTRA SUR UN TELEPHONE HAUT DE GAMME (11/11, gpu.ts) : sa puce graphique et sa memoire lui ouvrent
// le palier 3, mais il part du palier 2 comme les autres et n'y monte que si la course est fluide
// (tenirLaCadence). S'il en retombe, il s'en souvient : plus d'ULTRA sur cet appareil.
const ULTRA_REFUSE_CLE = 'sprinter_palier3d-ultra-refuse';
const PUCE_FORTE = TELEPHONE && gpuHautDeGamme(gpuDeLAppareil(), (globalThis.navigator as any)?.deviceMemory);
const TELEPHONE_FORT = PUCE_FORTE
  && (() => { try { return localStorage.getItem(ULTRA_REFUSE_CLE) == null; } catch { return true; } })();
const PALIER_MAX = TELEPHONE && !TELEPHONE_FORT ? 2 : 3, PALIER_MIN = 0;
// LE CHOIX DU JOUEUR (22/12/2026, game/qualite.ts) passe avant la mesure : economie tient le palier 0, haute le plus
// haut que la puce permet (sans le refus d'ULTRA memorise). Aucun des deux n'ecrit le palier retenu : auto le retrouve.
const palierAuto = () => Math.max(0, Math.min(PALIER_MAX, palierRetenu ?? (TELEPHONE ? 2 : 3)));
function palierDuJoueur() {
  const q = qualiteDuJoueur();
  return q === 'economie' ? 0 : q === 'haute' ? (TELEPHONE && !PUCE_FORTE ? 2 : 3) : palierAuto();
}
export let palier = PALIER_FORCE != null ? Math.max(0, Math.min(3, +PALIER_FORCE | 0))
  : QUALITE === 'ultra' ? 3 : QUALITE === 'plein' ? 2 : palierDuJoueur();
// LE PALIER DES PROGRAMMES (10/12, fluidite des applis) : ce qui change les shaders (le halo, les ombres
// du soleil) ne suit le palier qu'au stade suivant, la ou il est precompile (laisserCompiler). Une
// baisse en pleine course n'entraine donc aucune compilation au milieu de la course.
export let palierProgrammes = palier;
// les pieces et les boss se choisissent au chargement : pleins seulement en ULTRA
export let ULTRA = palier >= 3;
// LE TELEPHONE NE DESCEND PAS SOUS 1,5 PIXEL PAR POINT (24/10, l'auteur : « je ne veux pas de
// crenelage », « les lignes ne sont toujours pas droites ») : a un pixel par point, les lignes de
// couloir se crenelaient en escaliers. 1,5 dessine encore 44 % de pixels de moins que 2. Au
// palier 0, le telephone garde donc 1,5 et ne perd que les ombres.
// LE TELEPHONE A PETITE MEMOIRE (<= 2 Go annonces, memoire-appareil.ts ; 14/12/2026) reste a 1,5 a tous les paliers :
// au palier 2, 2 pixels par point remplissaient pres de deux fois plus de memoire graphique (la toile et le tampon
// du halo, anticrenele en quatre echantillons) sur des appareils qui saturent. 1,5 est le plancher voulu pour les
// lignes de couloir (plus haut) : on ne descend pas en dessous.
export const RATIO = PETITE_MEMOIRE ? [1.5, 1.5, 1.5, 1.5] : TELEPHONE ? [1.5, 1.5, 2, 3] : [1, 1.5, 2, 3];
// LA RESOLUTION AVANT LES REGLAGES, AU TELEPHONE (etape 4 de la fluidite, 15/12/2026 : « un systeme d'adaptation
// dynamique temps reel doit ajuster proprement l'echelle de resolution interne sans jamais alterer le contenu du jeu »).
// Sous 60 images par seconde, la course se dessine d'abord avec moins de pixels par point (game/echelle-adaptative.ts) :
// du plafond du palier jusqu'a 1,5 (jamais en dessous : le crenelage, voir plus haut). Les ombres, le halo, la foule
// et les pieces ne bougent pas. Le palier ne descend plus que si moins de pixels n'y peut plus rien (deja au plancher,
// ou une baisse qui n'a pas aide : processeur lent, iPhone plafonne a 30). Un telephone qui tient 60 images reste au
// plafond ; a petite memoire (RATIO a 1,5 partout), il n'a rien a baisser et garde l'algorithme d'avant. L'ordinateur
// garde sa propre baisse de densite (10/12, plus bas). ?echelle=0 rend le comportement d'avant (comparaison).
const ECHELLE = TELEPHONE && Q.get('echelle') !== '0';
export const echelle = new EchelleAdaptative({
  plafond: () => densiteDuPalier(),
  plancher: () => Math.min(densiteDuPalier(), 1.5),
  appliquer: (r) => { if (!renderer) return; renderer.setPixelRatio(r); dimensionner(); },
});
(globalThis as any).__echelle3d = () => ({ ratio: echelle.ratio, changements: echelle.changements, peutBaisser: echelle.peutBaisser(), palier, actif: ECHELLE });
let intervalles: number[] = [], mesure = 0, fluide = 0, aBaisse = false;
let qualiteApres = 0;
// UNE IMAGE LENTE SE JUGE CONTRE LA CADENCE DE L'ECRAN, pas contre un seuil fixe. Un iPhone en
// economie d'energie (Safari plafonne alors a 30 images/s) donnait 33 ms a chaque image : toutes
// « lentes » sous un seuil de 22 ms, et le palier tombait a 0 des la presentation. La cadence de
// base est le 20e centile des intervalles de la fenetre ; une image est lente au-dela d'une fois
// et demie cette base, entre 34 ms (le seuil d'avant le 10/11, que le Flip tenait en course au
// palier 2 ; 22 ms le faisait tomber) et 39 ms (sous 26 images/s, c'est lent quelle que soit la base).
const IMAGE_LENTE_MIN = 0.034, IMAGE_LENTE_MAX = 0.039;
/** La mesure de cadence repart de zero (la scene vient d'etre cachee). */
export function oublierLaMesure() { mesure = 0; intervalles = []; echelle.oublier(); }
/** Un stade neuf compile ses shaders : une seconde sans juger la cadence. C'est aussi ici que le palier
 *  des programmes (halo, ombres du soleil) prend effet : la precompilation du stade le couvre (10/12). */
export function laisserCompiler() { appliquerLesProgrammes(); qualiteApres = performance.now() + 1000; oublierLaMesure(); }
/** Le halo et les ombres du soleil suivent le palier, mais seulement a la presentation d'un stade (10/12). */
function appliquerLesProgrammes() {
  palierProgrammes = palier;
  if (soleil) soleil.castShadow = OMBRES && palierProgrammes > 0;
}
function seuilImageLente(dts: number[]) {
  const tries = [...dts].sort((a, b) => a - b);
  const base = tries[Math.floor(tries.length * 0.2)] || 1 / 60;
  // SUR ORDINATEUR (10/12) : sous 50 images/s, c'est lent, quelle que soit la cadence de l'ecran (un 144 Hz
  // dont la base est basse ne doit pas excuser une course a 40 images/s)
  if (!TELEPHONE) return Math.min(IMAGE_LENTE_MAX, Math.max(1 / 50, base * 1.5));
  return Math.min(IMAGE_LENTE_MAX, Math.max(IMAGE_LENTE_MIN, base * 1.5));
}
// LA CARTE D'OMBRE DU SOLEIL (10/12, PC) : 4096 au palier 3 sur un ordinateur a GPU dedie ou Apple (voir plus bas), sinon
// 2048 au palier 3 comme avant. Changer la taille de la carte ne recompile aucun programme.
let pcPuissant: boolean | null = null;
export function tailleDOmbre(p: number): number {
  if (p >= 3) {
    // gpuHautDeGamme ne connait que les puces de telephone (Adreno, Mali...) : un ordinateur se juge a part.
    // Tout GPU nomme est puissant, sauf les puces integrees Intel et les rendus logiciels. Si le nom est cache
    // (''), on reste a 2048. Un PC qui ne tient pas 4096 descend de palier, et la carte avec lui.
    if (pcPuissant === null) {
      const gpu = TELEPHONE ? '' : gpuDeLAppareil();
      pcPuissant = gpu !== '' && !/Intel|SwiftShader|llvmpipe|Software|Microsoft Basic|Mali|Adreno|PowerVR/i.test(gpu);
    }
    return pcPuissant ? 4096 : 2048;
  }
  return p === 2 ? 1024 : 512;
}
// La densite de pixels du palier, plafonnee par l'ecran (la meme formule qu'au demarrage, scene.ts).
function densiteDuPalier() { return Math.min(RATIO[palier], window.devicePixelRatio || 1); }
// Ce qui ne change pas les shaders s'applique tout de suite, en course (10/12) : la densite de pixels et la
// taille de la carte d'ombre (la carte se refait sans recompiler, les programmes restent).
function appliquerLePalier() {
  if (!renderer) return;
  // (au telephone, un nouveau palier repart de son plafond : l'echelle le reprend de la)
  renderer.setPixelRatio(ECHELLE ? echelle.reprendre() : densiteDuPalier());
  const t = tailleDOmbre(palier);
  if (soleil && soleil.shadow.mapSize.x !== t) {
    soleil.shadow.mapSize.set(t, t);
    if (soleil.shadow.map) { soleil.shadow.map.dispose(); (soleil.shadow as any).map = null; }
  }
  dimensionner();
}
// Le choix se fait dans les parametres, a l'accueil : il s'applique aussitot, programmes compris (rien ne court).
// Les pieces pleines de l'ULTRA, elles, attendent le prochain lancement, comme quand auto remonte.
suivreQualite(() => {
  if (PALIER_FORCE != null || QUALITE != null) return;
  palier = palierDuJoueur();
  if (palier < 3) ULTRA = false;
  aBaisse = false; fluide = 0;
  oublierLaMesure();
  appliquerLesProgrammes();
  appliquerLePalier();
});
/** Une baisse durable sur 2,5 s de course allege le rendu ; une image isolee ne suffit pas. */
export function tenirLaCadence(dt: number, enCourse: boolean) {
  // SEULE LA COURSE SE JUGE (retabli le 10/11, apres la video du Flip) : la presentation et le
  // decompte chargent encore (stade, foule, shaders) et faisaient tomber au palier 0 un appareil
  // qui tient le palier 2 en course. La premiere seconde d'un stade laisse aussi ses shaders se
  // compiler. Un retour d'onglet (> 1 s) ne compte pas comme une cadence perdue.
  if (!renderer || !dt || dt > 1 || QUALITE === 'ultra' || PALIER_FORCE != null || !enCourse || performance.now() < qualiteApres) return;
  if (ECHELLE) echelle.image(dt * 1000);
  const voulu = QUALITE == null ? qualiteDuJoueur() : 'auto';
  if (voulu === 'economie') return;
  mesure += dt; intervalles.push(dt);
  if (mesure < 2.5) return;
  const dureeMesuree = mesure, seuil = seuilImageLente(intervalles);
  const lentes = intervalles.reduce((s, d) => s + (d > seuil ? d : 0), 0);
  // un quart du temps en images lentes, c'est deja une course qui saccade (au Flip, en ULTRA :
  // 40 images/s, une image sur six a 33 ms)
  const part = lentes / mesure, trop = part > 0.25;
  mesure = 0; intervalles = [];
  // ON REMONTE AUSSI (« la qualite du jeu est basse meme en ultra », l'auteur, 24/10) : un
  // telephone qui avait saccade une fois restait au palier bas pour toujours. Dix secondes de
  // course fluide (moins d'une image lente sur trente), sans avoir baisse dans la visite : un
  // palier de plus, jusqu'a celui de l'appareil. Seule la course compte pour remonter.
  if (!trop) {
    fluide = part < 0.03 ? fluide + dureeMesuree : 0;
    if (fluide >= 10) {
      // SUR ORDINATEUR (10/12) : la densite remonte d'un quart avant qu'un palier de plus ne soit tente
      if (!TELEPHONE && renderer.getPixelRatio() < densiteDuPalier()) {
        renderer.setPixelRatio(Math.min(densiteDuPalier(), renderer.getPixelRatio() + 0.25)); dimensionner(); fluide = 0;
      // (au telephone, seulement a pleine resolution : un palier de plus n'a de sens que si l'echelle n'a plus rien a rendre)
      } else if (voulu === 'auto' && !aBaisse && palier < PALIER_MAX && (!ECHELLE || echelle.auPlafond())) {
        palier++; fluide = 0;
        appliquerLePalier();
        try { localStorage.setItem(PALIER_CLE, String(palier)); } catch { /* le palier vaut pour la visite */ }
      }
    }
    return;
  }
  fluide = 0;
  // au telephone, moins de pixels d'abord : l'echelle s'en charge tant qu'elle le peut, le palier attend
  if (ECHELLE && echelle.peutBaisser()) return;
  aBaisse = true;
  // SUR ORDINATEUR (10/12) : la densite de pixels baisse la premiere, par quarts de point, sans descendre sous le
  // plancher du palier inferieur. Le palier ne baisse qu'une fois ce plancher atteint (sinon, on ne gagnerait rien).
  // Au telephone, on passe directement au palier, comme avant.
  if (!TELEPHONE) {
    // Le plancher se compte depuis la densite reelle du palier (plafonnee par l'ecran), pas depuis RATIO : sur
    // un ecran a 1 ou 2 points par pixel, RATIO[palier - 1] est deja atteint et l'on sautait le palier tout de suite.
    // Deux quarts de point au plus, jamais sous 0,75.
    const plancher = Math.max(0.75, densiteDuPalier() - 0.5);
    const actuelle = renderer.getPixelRatio();
    if (actuelle > plancher) { renderer.setPixelRatio(Math.max(plancher, actuelle - 0.25)); dimensionner(); return; }
  }
  if (palier <= PALIER_MIN || voulu === 'haute') return;
  if (palier === 3 && TELEPHONE) try { localStorage.setItem(ULTRA_REFUSE_CLE, '1'); } catch { /* il reessaiera a la prochaine visite */ }
  palier--;
  ULTRA = false;
  appliquerLePalier();
  try { localStorage.setItem(PALIER_CLE, String(palier)); } catch { /* le palier vaut pour la visite */ }
}
// LE COMPTEUR D'IMAGES (?ips=1) : pour mesurer sur un telephone (« teste sur telephone », l'auteur, 28/10) — les
// images par seconde et la pire image de la derniere seconde, en haut a gauche
let ipsBoite: HTMLDivElement | null = null, ipsN = 0, ipsT0 = 0, ipsPire = 0, ipsPrec = 0;
export function compterLesImages() {
  const t = performance.now();
  if (!ipsBoite) {
    ipsBoite = document.createElement('div');
    ipsBoite.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99999;font:700 13px ui-monospace,Menlo,monospace;color:#7fff7f;background:rgba(0,0,0,.65);padding:3px 6px;border-radius:4px;pointer-events:none';
    document.body.appendChild(ipsBoite); ipsT0 = t; ipsPrec = t;
  }
  ipsN++; ipsPire = Math.max(ipsPire, t - ipsPrec); ipsPrec = t;
  // LE NIVEAU S'AFFICHE AVEC LA CADENCE (10/11, pour comparer des mesures sur telephone) : sans
  // lui, on ne savait pas quel palier le reglage automatique avait choisi pendant la course.
  if (t - ipsT0 >= 1000) {
    const r = renderer ? renderer.getPixelRatio() : 0;
    const qui = (PALIER_FORCE != null ? 'force' : QUALITE === 'ultra' ? 'ultra' : TELEPHONE_FORT ? 'auto, ultra permis' : 'auto')
      + (ECHELLE && PALIER_FORCE == null && QUALITE !== 'ultra' ? `, echelle ${echelle.changements}` : '');
    ipsBoite.textContent = `${Math.round(ipsN * 1000 / (t - ipsT0))} i/s · pire ${Math.round(ipsPire)} ms · niveau ${palier} ${qui} · ${String(+r.toFixed(2)).replace('.', ',')} px`
      + (toile ? ` · ${toile.width}×${toile.height}` : '');
    ipsN = 0; ipsT0 = t; ipsPire = 0;
  }
}
export const IPS = Q.get('ips') !== null;
