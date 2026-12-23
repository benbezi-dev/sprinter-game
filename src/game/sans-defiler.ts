/**
 * TOUT A VUE QUAND C'EST POSSIBLE, ET LE DOIGT GLISSE POUR LE RESTE (l'auteur, 22/12/2026).
 *
 * « Il ne faut pas de scroll dans le jeu pour acceder aux informations » : un debut de course, une fin de
 * course, un resultat se lisent d'un coup d'oeil, et le detail s'ouvre en touchant quelque chose. Cela se regle
 * dans chaque ecran. Ce module n'aide qu'a la marge : un ecran qui depasse d'un cheveu se tasse, au lieu
 * d'obliger a glisser pour trois lignes.
 *
 * CE QU'IL NE FAIT PLUS : decouper en pages. Il l'a fait une journee, barre « ‹ 1 / 2 › » comprise : « tu dois
 * appuyer sur page 1, page 2, non, c'est pas un livre non plus ». Et il prenait au doigt des glissers qui ne lui
 * appartenaient pas : « quand je dis plus de scroll, ca veut pas dire plus de glisser ».
 *
 * Pour chaque cadre `overflow-y-auto` qui deborde, dans l'ordre :
 *   1. les listes qu'il contient cedent de la hauteur ; une petite liste qui n'aurait plus que deux ou trois lignes
 *      est depliee dans l'ecran, plutot que de glisser dans un cadre qui glisse ;
 *   2. l'ecran se resserre d'un bloc, jamais sous ZOOM_MIN (en dessous, les petits textes ne se lisent plus) ;
 *   3. s'il deborde encore, on n'y touche pas : il glisse au doigt, tel qu'il est dessine.
 *
 * data-defile-libre  sur un cadre (ou au-dessus) : on n'y touche pas (les pages de l'auteur, hors du jeu).
 * data-tient         l'ecran se reduit deja tout seul (use-tenir-dans-lecran, use-menu-sans-defiler) : rien a faire.
 * data-tchat         une conversation : l'ecran peut lui prendre de la hauteur, jamais la deplier.
 */
const CADRES = '[class*="overflow-y-auto"],[class*="overflow-auto"],[class*="overflow-y-scroll"]';
const ZOOM_MIN = 0.85, LISTE_MIN = 190, LISTE_BIEN = 300, JEU = 3;

const zoomes = new Map<HTMLElement, HTMLElement[]>();
const depliees = new Set<HTMLElement>();
/** Les listes dont on a change la taille, avec le style qu'elles portaient. */
const forcees = new Map<HTMLElement, Partial<CSSStyleDeclaration>>();
function forcer(l: HTMLElement, st: Partial<CSSStyleDeclaration>) {
  if (!forcees.has(l)) { const { maxHeight, minHeight, height, overflow, flex } = l.style; forcees.set(l, { maxHeight, minHeight, height, overflow, flex }); }
  Object.assign(l.style, forcees.get(l), st);
}
function rendre(l: HTMLElement) {
  const avant = forcees.get(l);
  if (avant) Object.assign(l.style, avant);
  forcees.delete(l); depliees.delete(l);
}
const connus = new WeakSet<Element>();

const saisie = (c: HTMLElement) => {
  const a = document.activeElement as HTMLElement | null;
  return !!a && a !== c && c.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
};
const deborde = (c: HTMLElement) => c.scrollHeight - c.clientHeight > JEU;

function cadres(): HTMLElement[] {
  return (Array.from(document.querySelectorAll(CADRES)) as HTMLElement[]).filter(c =>
    !c.closest('[data-defile-libre],[data-tchat],[data-radix-popper-content-wrapper]') && !/^(PRE|TEXTAREA)$/.test(c.tagName)
    && c.clientHeight > 0 && /auto|scroll/.test(getComputedStyle(c).overflowY));
}

function dezoomer(c: HTMLElement) {
  for (const x of zoomes.get(c) || []) x.style.zoom = '';
  zoomes.delete(c);
}

function ranger(c: HTMLElement) {
  if (c.hasAttribute('data-tient')) return;
  const tape = saisie(c);
  if (!tape) dezoomer(c);          // on ne change pas la taille du texte sous les doigts de qui ecrit
  if (!deborde(c)) return;

  const touchees: HTMLElement[] = [];
  const listes = (Array.from(c.querySelectorAll(CADRES)) as HTMLElement[])
    .filter(l => !l.closest('[data-defile-libre]') && l.clientHeight > 0 && deborde(l));
  for (const l of listes) {
    const trop = Math.max(0, c.scrollHeight - c.clientHeight);
    if (trop <= JEU) break;
    if (l.offsetHeight - trop >= LISTE_BIEN || l.hasAttribute('data-tchat')) {
      if (l.clientHeight <= LISTE_MIN) continue;
      forcer(l, { maxHeight: `${Math.max(LISTE_MIN, l.offsetHeight - trop)}px`, minHeight: '0px' });
      touchees.push(l);
    } else if (l.scrollHeight < c.clientHeight * 1.5) {
      // une longue liste garde son cadre : depliee, elle enverrait les boutons du dessous a cent lignes d'ici
      dezoomer(l);
      forcer(l, { maxHeight: 'none', height: 'auto', overflow: 'visible', flex: 'none' });
      depliees.add(l);
    }
  }

  if (deborde(c) && !tape && c.scrollHeight < c.clientHeight * 1.45) {
    const enfants = (Array.from(c.children) as HTMLElement[]).filter(x => x.style && !/absolute|fixed/.test(getComputedStyle(x).position));
    let tient = false;
    for (let z = 0.97; z >= ZOOM_MIN - 0.001 && !tient; z -= 0.03) {
      for (const x of enfants) x.style.zoom = z.toFixed(2);
      tient = !deborde(c);
    }
    zoomes.set(c, enfants);
    if (!tient) dezoomer(c);
  }
  // l'ecran glissera de toute facon : inutile d'avoir rogne ses listes
  if (deborde(c)) touchees.forEach(rendre);
}

let prevu = 0, depuis = 0;
const taille = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(l => planifier(false, ...l.map(x => x.target)));
/** Les ecrans a remesurer ; `tout` au premier passage, a la rotation, quand un ecran s'ouvre. */
const bouges = new Set<Element>();
let tout = true;
const racine = (n: Element) => {
  let r = n.closest(CADRES);
  for (let p = r; p; p = p.parentElement?.closest(CADRES) || null) r = p;
  return r;
};

// Un ecran glisse souvent en entrant : ce qu'on mesure alors est decale de quelques pixels. On repasse une fois pose.
let confirme = 0, confirmeTout = false;
const aConfirmer = new Set<Element>();
/** Le doigt est pose, ou l'elan court encore : remesurer maintenant arreterait le glisser net. */
let doigts = false, dernierGlisser = -1e9;

function passer(pose = false) {
  prevu = 0;
  if (doigts || performance.now() - dernierGlisser < 200) { prevu = window.setTimeout(() => passer(pose), 220); return; }
  depuis = 0;
  const tous = tout, vus = new Set(bouges);
  const aRevoir = (c: Element) => tous || vus.has(racine(c)!);
  tout = false; bouges.clear();
  if (!pose) {
    confirmeTout ||= tous; for (const r of vus) aConfirmer.add(r);
    clearTimeout(confirme);
    confirme = window.setTimeout(() => {
      tout ||= confirmeTout; for (const r of aConfirmer) bouges.add(r);
      confirmeTout = false; aConfirmer.clear();
      if (prevu) clearTimeout(prevu);
      passer(true);
    }, 550);
  }
  for (const c of [...zoomes.keys()]) if (!c.isConnected) zoomes.delete(c);
  // Tout se mesure sans nos propres traces, ce qui peut raccourcir un ecran un instant et le faire remonter : on
  // releve ou l'on lisait (le bas du fil pour une conversation, sinon la ligne) et l'on y revient. Rien n'est
  // dessine entre-temps.
  const lus = (Array.from(document.querySelectorAll(CADRES)) as HTMLElement[]).filter(f => f.scrollTop > 0 || f.hasAttribute('data-tchat'))
    .map(f => ({ f, y: f.scrollTop, bas: f.hasAttribute('data-tchat') && f.scrollHeight - f.scrollTop - f.clientHeight < 24 }));
  for (const l of [...forcees.keys()]) if (!l.isConnected || aRevoir(l)) rendre(l);
  // de l'exterieur vers l'interieur : l'ecran dit d'abord a ses listes la hauteur qui leur reste
  for (const c of cadres()) {
    if (depliees.has(c) || !aRevoir(c)) continue;
    try { ranger(c); } catch { dezoomer(c); }
    for (const x of [c, ...Array.from(c.children)]) if (!connus.has(x)) { connus.add(x); taille?.observe(x); }
  }
  for (const { f, y, bas } of lus) {
    const la = bas ? f.scrollHeight - f.clientHeight : y;
    if (Math.abs(f.scrollTop - la) > 1) f.scrollTop = la;
  }
}
/** Un nouvel ecran se range a l'image suivante ; ce qui bouge encore attend d'etre pose. */
function planifier(vite = false, ...ou: Element[]) {
  if (!ou.length) tout = true;
  for (const n of ou) { const r = racine(n); if (r) bouges.add(r); }
  const t = performance.now();
  depuis ||= t;
  if (prevu) clearTimeout(prevu);
  prevu = window.setTimeout(() => passer(), vite || t - depuis > 300 ? 0 : 90);
}

export function brancherSansDefiler() {
  // seul compte ce qui bouge dans un cadre : le reste (un chrono, un halo) ne remesure rien
  const dedans = (n: EventTarget | null) => n instanceof Element && !!n.closest(CADRES);
  new MutationObserver(ms => {
    const ou: Element[] = [];
    let neuf = false;
    for (const m of ms) for (const n of [...Array.from(m.addedNodes), ...Array.from(m.removedNodes)]) {
      if (dedans(m.target)) ou.push(m.target as Element);
      if (n instanceof HTMLElement && n.isConnected && (n.matches(CADRES) || n.querySelector(CADRES))) neuf = true;
    }
    if (neuf) planifier(true); else if (ou.length) planifier(false, ...ou);
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', () => planifier());
  // les polices et les images changent les hauteurs apres coup
  document.fonts?.ready.then(() => planifier()).catch(() => { /* sans */ });
  window.addEventListener('load', e => { if (dedans(e.target)) planifier(false, e.target as Element); }, true);

  const touche = (e: TouchEvent) => { doigts = e.touches.length > 0; };
  for (const t of ['touchstart', 'touchend', 'touchcancel'] as const) window.addEventListener(t, touche, { capture: true, passive: true });
  document.addEventListener('scroll', () => { dernierGlisser = performance.now(); }, { capture: true, passive: true });
  planifier(true);
}
