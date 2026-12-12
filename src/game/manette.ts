/* ---------------------------------------------------------------------------
   LA MANETTE (Gamepad API) — sur PC comme sur le telephone
   ---------------------------------------------------------------------------
   Une manette branchee en USB ou appairee en Bluetooth est lue ici, sur le
   site comme dans l'appli (WebView Android, WKWebView iOS) : l'API Gamepad est
   la meme partout, seule la disposition « standard » des boutons compte.

   DEUX MODES, SELON CE QUI EST A L'ECRAN.

   En course (decompte et course, hors pause), la manette fait ce que font les
   deux paves : chaque cote a plusieurs boutons, pour que chacun alterne avec
   les doigts qu'il prefere — gachettes, boutons de tranche, X/B, ou la croix.
   Le cote reste « tenu » tant qu'un de ses boutons l'est : c'est ce qui porte
   le vol d'une haie, exactement comme un pouce pose sur son pave.

     gauche : LB, LT, X, croix gauche       droite : RB, RT, B, croix droite
     A ou croix bas : le casse               Y ou croix haut : coup de coude
     clic d'un stick : couloir 2 / corde     Start : pause

   Partout ailleurs, la manette deplace le focus d'un bouton a l'autre
   (croix ou stick gauche), A valide, B fait Echap (ferme la fenetre ouverte),
   le stick droit fait defiler, Select rouvre l'aide des boutons
   (AideManette.tsx, ouverte d'elle-meme a l'arrivee de la premiere manette).

   Les sauts (longueur, triple, hauteur) gardent la croix et A pour leurs
   boutons : les jambes y sont LB/LT/X et RB/RT/B. La ville et le poids
   prennent la manette eux-memes (prendreLaManette, plus bas). Les gachettes et boutons de tranche y envoient
   les fleches gauche/droite du clavier : les seances d'entrainement, qui
   ecoutent le clavier, se jouent ainsi sans code a part.
--------------------------------------------------------------------------- */
import {
  SprinterApp, padPress, padRelease, setTouchInput, casser, coupDeCoude,
  changerCouloir, pauseRace, resumeRace, passerLOuverture,
} from '@/game/engine';

// Disposition « standard » (https://w3c.github.io/gamepad/#remapping).
const B = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7,
  SELECT: 8, START: 9, L3: 10, R3: 11, HAUT: 12, BAS: 13, GAUCHE: 14, DROITE: 15,
} as const;

const COTE_GAUCHE = [B.LB, B.LT, B.X, B.GAUCHE];
const COTE_DROIT = [B.RB, B.RT, B.B, B.DROITE];

/** Une gachette analogique compte comme appuyee a partir de ce seuil. */
const SEUIL_GACHETTE = 0.35;
/** Le stick : zone morte, puis seuil de direction. */
const SEUIL_STICK = 0.55;
/** Repetition de la navigation quand on garde la direction. */
const REPET_PREMIER = 380;
const REPET_SUITE = 130;

type Dir = 'haut' | 'bas' | 'gauche' | 'droite';

const enCourse = (): boolean => {
  const G = SprinterApp.G;
  return !!G && (G.state === 'race' || G.state === 'count') && !G.paused;
};

const appuye = (b: GamepadButton | undefined): boolean =>
  !!b && (b.pressed || b.value > SEUIL_GACHETTE);

/* ---------------------------------------------------------------------------
   Navigation dans les menus
--------------------------------------------------------------------------- */

const FOCUSABLES = [
  'button:not([disabled])', 'a[href]', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', '[role="button"]', '[role="tab"]',
  '[role="radio"]', '[role="switch"]', '[role="checkbox"]', '[role="menuitem"]', '[role="option"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** La fenetre au premier plan, s'il y en a une : on n'en sort pas. */
function racineActive(): Element {
  const modales = Array.from(document.querySelectorAll(
    '[aria-modal="true"], [role="dialog"], [role="alertdialog"]'));
  for (let i = modales.length - 1; i >= 0; i--) {
    const r = modales[i].getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return modales[i];
  }
  return document.body;
}

function defilable(el: Element | null): HTMLElement | null {
  for (let n = el?.parentElement; n && n !== document.body; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (/(auto|scroll)/.test(s.overflowY + s.overflowX)
        && (n.scrollHeight > n.clientHeight + 2 || n.scrollWidth > n.clientWidth + 2)) return n;
  }
  return null;
}

/** L'element est-il vraiment atteignable : visible, et pas recouvert par un voile ? */
function atteignable(el: HTMLElement): boolean {
  if (el.closest('[aria-hidden="true"], [inert]')) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const s = getComputedStyle(el);
  if (s.visibility === 'hidden' || s.pointerEvents === 'none' || Number(s.opacity) === 0) return false;
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const W = window.innerWidth, H = window.innerHeight;
  if (cx >= 0 && cy >= 0 && cx < W && cy < H) {
    const dessus = document.elementFromPoint(cx, cy);
    return !!dessus && (el === dessus || el.contains(dessus) || dessus.contains(el));
  }
  // Hors de l'ecran : atteignable si la liste qui le porte, elle, est visible.
  const boite = defilable(el);
  if (!boite) return true;
  const b = boite.getBoundingClientRect();
  const bx = Math.min(Math.max(b.left + b.width / 2, 0), W - 1);
  const by = Math.min(Math.max(b.top + b.height / 2, 0), H - 1);
  const dessus = document.elementFromPoint(bx, by);
  return !!dessus && boite.contains(dessus);
}

function candidats(): HTMLElement[] {
  const racine = racineActive();
  return (Array.from(racine.querySelectorAll(FOCUSABLES)) as HTMLElement[]).filter(atteignable);
}

function centre(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
}

/** Le bouton a viser quand rien n'a encore le focus : le plus grand a l'ecran (« JOUER »). */
function parDefaut(liste: HTMLElement[]): HTMLElement | null {
  const marque = liste.find(e => e.hasAttribute('data-manette-defaut') || e.hasAttribute('autofocus'));
  if (marque) return marque;
  let meilleur: HTMLElement | null = null, aire = -1;
  for (const e of liste) {
    const r = e.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) continue;
    const a = r.width * r.height;
    if (a > aire) { aire = a; meilleur = e; }
  }
  return meilleur || liste[0] || null;
}

function poserFocus(el: HTMLElement) {
  document.documentElement.classList.add('manette');
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function naviguer(dir: Dir) {
  const liste = candidats();
  if (!liste.length) return;
  const actif = document.activeElement as HTMLElement | null;
  if (!actif || actif === document.body || !liste.includes(actif)) {
    const d = parDefaut(liste);
    if (d) poserFocus(d);
    return;
  }
  const o = centre(actif);
  let meilleur: HTMLElement | null = null, score = Infinity;
  for (const e of liste) {
    if (e === actif) continue;
    const c = centre(e);
    const dx = c.x - o.x, dy = c.y - o.y;
    // Distance dans l'axe demande, et ecart sur l'autre axe, penalise : on
    // prefere le voisin aligne au voisin plus proche mais de biais.
    let avance: number, ecart: number;
    if (dir === 'droite') { avance = c.r.left - o.r.right + o.r.width / 2; ecart = dy; if (dx <= 4) continue; }
    else if (dir === 'gauche') { avance = o.r.left - c.r.right + o.r.width / 2; ecart = dy; if (dx >= -4) continue; }
    else if (dir === 'bas') { avance = c.r.top - o.r.bottom + o.r.height / 2; ecart = dx; if (dy <= 4) continue; }
    else { avance = o.r.top - c.r.bottom + o.r.height / 2; ecart = dx; if (dy >= -4) continue; }
    const s = Math.max(avance, 0) + Math.abs(ecart) * 2.2;
    if (s < score) { score = s; meilleur = e; }
  }
  if (meilleur) { poserFocus(meilleur); return; }
  // Rien plus loin dans cette direction : on fait defiler la liste, s'il y en a une.
  const boite = defilable(actif) || document.scrollingElement;
  if (boite && (dir === 'haut' || dir === 'bas')) {
    boite.scrollBy({ top: (dir === 'bas' ? 1 : -1) * boite.clientHeight * 0.5, behavior: 'smooth' });
  }
}

/** Les props React d'un element du DOM (React les y range sous une cle a suffixe). */
function propsReact(el: Element): Record<string, unknown> | null {
  for (const k in el) if (k.startsWith('__reactProps$')) return (el as any)[k];
  return null;
}

/**
 * Faire ce que ferait le doigt sur cet element. Beaucoup de boutons du jeu
 * reagissent a l'appui (`onPointerDown`) et pas au clic, pour repondre sans
 * attendre que le doigt se leve : un `click()` ne les declenche pas. On remonte
 * donc au premier element qui ecoute l'un ou l'autre, et on lui donne ce qu'il
 * attend.
 */
function activer(el: HTMLElement | null, profondeur = 1): boolean {
  for (let n = el, i = 0; n && i < profondeur; n = n.parentElement, i++) {
    const p = propsReact(n);
    if (p?.onClick) { n.click(); return true; }
    if (p?.onPointerDown) {
      const r = n.getBoundingClientRect();
      const o: PointerEventInit = { bubbles: true, cancelable: true, pointerId: 91, pointerType: 'mouse',
        isPrimary: true, button: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
      n.dispatchEvent(new PointerEvent('pointerdown', o));
      n.dispatchEvent(new PointerEvent('pointerup', { ...o, button: 0 }));
      return true;
    }
  }
  if (el && profondeur === 1) { el.click(); return true; }
  return false;
}

/** Un appui au milieu de l'ecran : ce qu'on fait au doigt sur les ecrans sans bouton. */
function appuiAuCentre() {
  activer(document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2) as HTMLElement | null, 10);
}

function focusUtile(): HTMLElement | null {
  const actif = document.activeElement as HTMLElement | null;
  return actif && actif !== document.body && candidats().includes(actif) ? actif : null;
}

function valider(auCentre = false) {
  const actif = focusUtile();
  if (actif) {
    if (actif.tagName === 'INPUT' || actif.tagName === 'TEXTAREA') {
      const t = (actif as HTMLInputElement).type;
      if (t !== 'checkbox' && t !== 'radio' && t !== 'button' && t !== 'submit') { actif.focus(); return; }
    }
    activer(actif);
    return;
  }
  const G = SprinterApp.G;
  if (G?.state === 'open') { passerLOuverture(); return; }
  // Les cinematiques se passent d'un appui sur l'ecran (CutScreen.tsx, « deux
  // appuis pour passer ») : A fait ce meme appui, au milieu de l'ecran. De
  // meme entre deux sauts, ou l'ecran entier sert de bouton.
  if (G?.state === 'cut' || auCentre) { appuiAuCentre(); return; }
  // Rien n'a le focus : le premier A le pose sur le bouton principal.
  const d = parDefaut(candidats());
  if (d) poserFocus(d);
}

function touche(type: 'keydown' | 'keyup', key: string, code = key) {
  const cible = document.activeElement && document.activeElement !== document.body
    ? document.activeElement : document.body;
  cible.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true }));
}

function defiler(dy: number) {
  const actif = document.activeElement as HTMLElement | null;
  const boite = (actif && defilable(actif)) || defilable(racineActive().querySelector(FOCUSABLES))
    || document.scrollingElement;
  boite?.scrollBy({ top: dy });
}

/* ---------------------------------------------------------------------------
   Les ecrans qui prennent la manette (la ville, le poids)
--------------------------------------------------------------------------- */

/** Ce qu'un ecran lit de la manette, a chaque image. */
export type LectureManette = {
  /** stick gauche (x a droite, y vers le BAS, comme l'API) et stick droit */
  ax: number; ay: number; rx: number; ry: number;
  /** le bouton est-il tenu, vient-il d'etre enfonce (disposition standard) */
  tenu(i: number): boolean; bas(i: number): boolean;
};
/** Ce que l'ecran a garde pour lui : le reste suit la navigation ordinaire. */
export type PriseManette = (m: LectureManette) => { deplacement?: boolean; a?: boolean } | null | void;

const prises: PriseManette[] = [];

/** Un ecran prend la manette ; la fonction rendue la lui reprend. La derniere prise l'emporte. */
export function prendreLaManette(f: PriseManette): () => void {
  prises.push(f);
  return () => { const i = prises.lastIndexOf(f); if (i >= 0) prises.splice(i, 1); };
}

export const BOUTON = B;

/* ---------------------------------------------------------------------------
   L'aide des boutons, a l'arrivee d'une manette (AideManette.tsx)
--------------------------------------------------------------------------- */

type Ecoute = (ouverte: boolean) => void;
const ecoutes = new Set<Ecoute>();
let aideOuverte = false;

export function ecouterAideManette(f: Ecoute): () => void {
  ecoutes.add(f); f(aideOuverte);
  return () => { ecoutes.delete(f); };
}
let courseSuspendue = false;
let aideArmee = false;
export function montrerAideManette(oui: boolean) {
  if (aideOuverte === oui) return;
  aideOuverte = oui;
  aideArmee = false;
  // Une manette branchee en pleine course : l'aide la suspend, et la rend en se fermant.
  if (oui && enCourse()) { pauseRace(); courseSuspendue = true; }
  else if (!oui && courseSuspendue) { courseSuspendue = false; if (SprinterApp.G?.paused) resumeRace(); }
  ecoutes.forEach(f => f(oui));
}

/* ---------------------------------------------------------------------------
   La boucle de lecture
--------------------------------------------------------------------------- */

let avant: boolean[] = [];
let coteTenu = { left: false, right: false };
// Un bouton de course deja enfonce quand la course commence (on validait le
// menu avec, ou on le gardait par megarde) ne compte qu'une fois relache :
// sinon il partirait comme un appui, et au decompte ce serait un faux depart.
let bloque = { left: false, right: false };
let etaitEnCourse = false;
let fleche = { left: false, right: false };
let dirTenue: Dir | null = null;
let prochaineRepet = 0;
let boucle = 0;

function relacherCourse() {
  const G = SprinterApp.G;
  for (const k of ['left', 'right'] as const) {
    if (coteTenu[k]) { coteTenu[k] = false; if (G?.touches) delete G.touches[k]; }
  }
}

function lacherFleches() {
  if (fleche.left) { fleche.left = false; touche('keyup', 'ArrowLeft'); }
  if (fleche.right) { fleche.right = false; touche('keyup', 'ArrowRight'); }
}

function lireManettes(): Gamepad[] {
  const brutes = navigator.getGamepads ? navigator.getGamepads() : [];
  return Array.from(brutes).filter((p): p is Gamepad => !!p && p.connected);
}

/** Croix, sinon stick gauche ; la direction se repete si on la garde. */
function directions(etat: boolean[], ax: number, ay: number, t: number) {
  let dir: Dir | null = null;
  if (etat[B.HAUT]) dir = 'haut';
  else if (etat[B.BAS]) dir = 'bas';
  else if (etat[B.GAUCHE]) dir = 'gauche';
  else if (etat[B.DROITE]) dir = 'droite';
  else if (Math.abs(ax) > SEUIL_STICK || Math.abs(ay) > SEUIL_STICK) {
    dir = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 'droite' : 'gauche') : (ay > 0 ? 'bas' : 'haut');
  }
  if (dir && dir !== dirTenue) { naviguer(dir); prochaineRepet = t + REPET_PREMIER; }
  else if (dir && t >= prochaineRepet) { naviguer(dir); prochaineRepet = t + REPET_SUITE; }
  dirTenue = dir;
}

/** Les deux cotes, comme les deux paves : appui, maintien, relache. */
function cotes(tenu: { left: boolean; right: boolean }) {
  const G = SprinterApp.G;
  if (!etaitEnCourse) bloque = { ...tenu };
  for (const k of ['left', 'right'] as const) {
    if (bloque[k]) { if (!tenu[k]) bloque[k] = false; continue; }
    if (tenu[k] && !coteTenu[k]) {
      coteTenu[k] = true;
      G.touches[k] = 1;
      padPress(k);
    } else if (!tenu[k] && coteTenu[k]) {
      coteTenu[k] = false;
      delete G.touches[k];
      padRelease(k);
    }
  }
  etaitEnCourse = true;
}

function image(t: number) {
  boucle = 0;
  const pads = lireManettes();
  if (!pads.length) { relacherCourse(); lacherFleches(); avant = []; return; }

  // Toutes les manettes branchees jouent ensemble : un bouton est appuye s'il
  // l'est sur l'une d'elles. Le stick gauche double la croix.
  const etat: boolean[] = [];
  let ax = 0, ay = 0, rx = 0, ry = 0;
  for (const p of pads) {
    p.buttons.forEach((b, i) => { if (appuye(b)) etat[i] = true; });
    const [x = 0, y = 0, x2 = 0, y2 = 0] = p.axes;
    if (Math.abs(x) > Math.abs(ax)) ax = x;
    if (Math.abs(y) > Math.abs(ay)) ay = y;
    if (Math.abs(x2) > Math.abs(rx)) rx = x2;
    if (Math.abs(y2) > Math.abs(ry)) ry = y2;
  }
  const bas = (i: number) => !!etat[i] && !avant[i];
  const quelquechose = etat.some(Boolean) || Math.abs(ax) > SEUIL_STICK || Math.abs(ay) > SEUIL_STICK;
  const G = SprinterApp.G;

  if (quelquechose && G) {
    // La manette a la main : la tolerance des doigts n'a plus lieu d'etre, et
    // les consignes parlent de ses boutons (engine.ts, consigneDuGeste).
    if (!G.aLaManette) { G.aLaManette = true; G.auClavier = true; setTouchInput(false); }
    try { SprinterApp.Audio_.init(); } catch { /* le son n'est pas vital */ }
  }

  // L'aide des boutons est ouverte : n'importe quel bouton la ferme, et ne fait rien d'autre.
  // (le bouton qui a fait apparaitre la manette, ou Select, est souvent encore
  // enfonce : l'aide n'ecoute qu'une fois tout relache)
  if (aideOuverte) {
    // La course reprendra comme une course qui commence : le bouton qui ferme
    // l'aide, s'il est un bouton de jambe, ne compte qu'une fois relache —
    // sinon, au decompte, fermer l'aide faisait un faux depart.
    etaitEnCourse = false;
    if (!aideArmee) aideArmee = !quelquechose;
    else if (etat.some((v, i) => v && !avant[i])) montrerAideManette(false);
    avant = etat;
    boucle = requestAnimationFrame(image);
    return;
  }
  // Select : rouvrir l'aide, n'importe ou.
  if (bas(B.SELECT)) {
    relacherCourse(); lacherFleches();
    montrerAideManette(true);
    avant = etat;
    boucle = requestAnimationFrame(image);
    return;
  }

  // LES SAUTS (longueur, triple, hauteur) : l'etat est 'race' tout le concours,
  // mais entre deux essais l'ecran porte des boutons (la barre a choisir, la
  // suite, quitter). Les deux cotes sont donc les seuls boutons de tranche et
  // X/B ; la croix et le stick restent a la navigation, et A valide.
  const sauts = !!G && G.state === 'race' && !G.paused && !!(G.appuiSaut || G.relacheSaut);

  if (sauts) {
    lacherFleches();
    cotes({
      left: [B.LB, B.LT, B.X].some(i => etat[i]),
      right: [B.RB, B.RT, B.B].some(i => etat[i]),
    });
    directions(etat, ax, ay, t);
    if (bas(B.A)) valider(true);
  } else if (enCourse()) {
    lacherFleches();
    dirTenue = null;
    cotes({
      left: COTE_GAUCHE.some(i => etat[i]),
      right: COTE_DROIT.some(i => etat[i]),
    });
    if (bas(B.A) || bas(B.BAS)) casser();
    if (bas(B.Y) || bas(B.HAUT)) coupDeCoude();
    if (bas(B.L3) || bas(B.R3)) changerCouloir(G.player?.couloir2 ? 1 : 2);
    if (bas(B.START)) pauseRace();
  } else {
    etaitEnCourse = false;
    relacherCourse();
    if (G?.paused && bas(B.START)) resumeRace();

    const prise = prises.length
      ? prises[prises.length - 1]({ ax, ay, rx, ry, tenu: i => !!etat[i], bas }) || null
      : null;

    if (prise?.deplacement) { lacherFleches(); dirTenue = null; }
    else {
      directions(etat, ax, ay, t);
      // Gachettes et tranches : les fleches du clavier, pour les ecrans qui les ecoutent.
      const g = [B.LB, B.LT].some(i => etat[i]), d = [B.RB, B.RT].some(i => etat[i]);
      if (g !== fleche.left) { fleche.left = g; touche(g ? 'keydown' : 'keyup', 'ArrowLeft'); }
      if (d !== fleche.right) { fleche.right = d; touche(d ? 'keydown' : 'keyup', 'ArrowRight'); }
      if (Math.abs(ry) > 0.25) defiler(ry * 18);
    }
    if (bas(B.A) && !prise?.a) valider();
    if (bas(B.B)) touche('keydown', 'Escape');
  }

  avant = etat;
  boucle = requestAnimationFrame(image);
}

function demarrer() {
  if (!boucle) boucle = requestAnimationFrame(image);
}

let branchee = false;

/** A appeler une fois au lancement. Sans manette, rien ne tourne. */
export function brancherManette() {
  if (branchee || typeof window === 'undefined' || !('getGamepads' in navigator)) return;
  branchee = true;
  const arrivee = () => {
    demarrer();
    // Une manette arrive : on montre ses boutons, une fois par session.
    if (!aideMontree) { aideMontree = true; montrerAideManette(true); }
  };
  window.addEventListener('gamepadconnected', arrivee);
  // L'evenement ne suffit pas : une manette deja branchee (et deja utilisee)
  // avant l'ouverture de la page n'en declenche aucun dans certains
  // navigateurs, et le jeu restait sourd. Tant que la boucle dort, on regarde
  // donc une fois par seconde si une manette est la.
  setInterval(() => { if (!boucle && lireManettes().length) arrivee(); }, 1000);
  // La souris ou le doigt reprennent la main : l'anneau de focus s'efface, et
  // les consignes reviennent aux paves ou au clavier. (Les appuis que la
  // manette simule elle-meme, non « isTrusted », ne comptent pas.)
  const rendre = (e: Event) => {
    if (!e.isTrusted) return;
    document.documentElement.classList.remove('manette');
    const G = SprinterApp.G;
    if (G?.aLaManette) G.aLaManette = false;
  };
  window.addEventListener('pointerdown', rendre, { capture: true, passive: true });
  window.addEventListener('keydown', rendre, { capture: true });

}

let aideMontree = false;
