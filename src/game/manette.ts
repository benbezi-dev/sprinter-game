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
   le stick droit fait defiler. Les gachettes et boutons de tranche y envoient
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

function valider() {
  const actif = document.activeElement as HTMLElement | null;
  if (actif && actif !== document.body && candidats().includes(actif)) {
    if (actif.tagName === 'INPUT' || actif.tagName === 'TEXTAREA') {
      const t = (actif as HTMLInputElement).type;
      if (t !== 'checkbox' && t !== 'radio' && t !== 'button' && t !== 'submit') { actif.focus(); return; }
    }
    actif.click();
    return;
  }
  const G = SprinterApp.G;
  if (G?.state === 'open') { passerLOuverture(); return; }
  // Les cinematiques se passent d'un appui sur l'ecran (CutScreen.tsx, « deux
  // appuis pour passer ») : A fait ce meme appui, au milieu de l'ecran.
  if (G?.state === 'cut') {
    (document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2) as HTMLElement | null)?.click();
    return;
  }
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

function lireManettes(): Gamepad[] {
  const brutes = navigator.getGamepads ? navigator.getGamepads() : [];
  return Array.from(brutes).filter((p): p is Gamepad => !!p && p.connected);
}

function image(t: number) {
  boucle = 0;
  const pads = lireManettes();
  if (!pads.length) { relacherCourse(); avant = []; return; }

  // Toutes les manettes branchees jouent ensemble : un bouton est appuye s'il
  // l'est sur l'une d'elles. Le stick gauche double la croix.
  const etat: boolean[] = [];
  let ax = 0, ay = 0, ry = 0;
  for (const p of pads) {
    p.buttons.forEach((b, i) => { if (appuye(b)) etat[i] = true; });
    const [x = 0, y = 0, , y2 = 0] = p.axes;
    if (Math.abs(x) > Math.abs(ax)) ax = x;
    if (Math.abs(y) > Math.abs(ay)) ay = y;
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

  if (enCourse()) {
    if (fleche.left) { fleche.left = false; touche('keyup', 'ArrowLeft'); }
    if (fleche.right) { fleche.right = false; touche('keyup', 'ArrowRight'); }
    dirTenue = null;
    const tenu = {
      left: COTE_GAUCHE.some(i => etat[i]),
      right: COTE_DROIT.some(i => etat[i]),
    };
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
    if (bas(B.A) || bas(B.BAS)) casser();
    if (bas(B.Y) || bas(B.HAUT)) coupDeCoude();
    if (bas(B.L3) || bas(B.R3)) changerCouloir(G.player?.couloir2 ? 1 : 2);
    if (bas(B.START)) pauseRace();
    etaitEnCourse = true;
  } else {
    etaitEnCourse = false;
    relacherCourse();
    if (G?.paused && bas(B.START)) resumeRace();

    // Direction : croix, sinon stick gauche ; repetee si on la garde.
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

    if (bas(B.A)) valider();
    if (bas(B.B)) touche('keydown', 'Escape');

    // Gachettes et tranches : les fleches du clavier, pour les ecrans qui les ecoutent.
    const g = [B.LB, B.LT].some(i => etat[i]), d = [B.RB, B.RT].some(i => etat[i]);
    if (g !== fleche.left) { fleche.left = g; touche(g ? 'keydown' : 'keyup', 'ArrowLeft'); }
    if (d !== fleche.right) { fleche.right = d; touche(d ? 'keydown' : 'keyup', 'ArrowRight'); }

    if (Math.abs(ry) > 0.25) defiler(ry * 18);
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
  window.addEventListener('gamepadconnected', demarrer);
  // La souris ou le doigt reprennent la main : l'anneau de focus s'efface, et
  // les consignes reviennent aux paves ou au clavier.
  const rendre = () => {
    document.documentElement.classList.remove('manette');
    const G = SprinterApp.G;
    if (G?.aLaManette) G.aLaManette = false;
  };
  window.addEventListener('pointerdown', rendre, { capture: true, passive: true });
  window.addEventListener('keydown', e => { if (e.isTrusted) rendre(); }, { capture: true });
  // Une manette deja branchee avant le chargement (selon le navigateur, elle
  // n'apparait qu'au premier appui, qui declenche alors gamepadconnected).
  if (lireManettes().length) demarrer();
}
