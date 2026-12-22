/**
 * RIEN NE DEFILE DANS LE JEU (l'auteur, 22/12/2026 : « il ne faut pas de scroll dans le jeu
 * pour acceder aux informations »).
 *
 * Une seule regle pour tous les ecrans, plutot qu'une retouche dans chacun : ce module repere
 * ce qui deborde (les cadres `overflow-y-auto`) et, dans l'ordre,
 *   1. fait ceder de la hauteur aux listes que l'ecran contient ; une liste qui n'aurait plus que deux ou
 *      trois lignes est depliee : ses lignes suivent dans les pages de l'ecran, qui les montre par dix ;
 *   2. resserre l'ecran d'un bloc, jamais sous ZOOM_MIN (en dessous, les petits textes ne se lisent plus) ;
 *   3. le decoupe en PAGES, avec une barre « ‹ 2 / 5 › ». Une page ne coupe jamais une ligne en deux.
 *
 * Le cadre reste un vrai cadre defilant (overflow: hidden) : scrollTop et scrollIntoView marchent
 * toujours, et le tchat qui descend au dernier message, « ma place », la manette, continuent sans rien
 * savoir d'ici. Et si ce module tombe en panne, le defilement d'origine revient : rien n'est jamais coupe.
 *
 * data-defile-libre  sur un cadre (ou au-dessus) : on n'y touche pas (les pages de l'auteur, hors du jeu).
 * data-tient         l'ecran se reduit deja tout seul (use-tenir-dans-lecran, use-menu-sans-defiler) : pas d'etape 2.
 * data-tchat         une conversation : elle defile au doigt, comme partout ailleurs (l'auteur, 22/12/2026, devant
 *                    « 17 / 22 » et un message coupe en deux). L'ecran peut lui prendre de la hauteur, jamais la decouper.
 */
const CADRES = '[class*="overflow-y-auto"],[class*="overflow-auto"],[class*="overflow-y-scroll"]';
const ZOOM_MIN = 0.85, LISTE_MIN = 190, LISTE_BIEN = 300, BARRE_H = 48, JEU = 3;

type Bloc = { el: HTMLElement; haut: number; bas: number };
type Page = { debut: number; fin: number; y: number };
type Etat = { barre: HTMLElement; pages: Page[]; page: number; blocs: Bloc[]; repere: HTMLElement | null };

const etats = new Map<HTMLElement, Etat>();
const zoomes = new Map<HTMLElement, HTMLElement[]>();
const cedes = new Set<HTMLElement>();
const depliees = new Set<HTMLElement>();
/** Les listes dont on a change la taille, avec le style qu'elles portaient. */
const forcees = new Map<HTMLElement, Partial<CSSStyleDeclaration>>();
function forcer(l: HTMLElement, st: Partial<CSSStyleDeclaration>) {
  if (!forcees.has(l)) { const { maxHeight, minHeight, height, overflow, flex } = l.style; forcees.set(l, { maxHeight, minHeight, height, overflow, flex }); }
  Object.assign(l.style, forcees.get(l), st);
}
const connus = new WeakSet<Element>();
let langue: () => string = () => 'fr';

const saisie = (c: HTMLElement) => {
  const a = document.activeElement as HTMLElement | null;
  return a && a !== c && c.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) ? a : null;
};

function cadres(): HTMLElement[] {
  return (Array.from(document.querySelectorAll(CADRES)) as HTMLElement[]).filter(c => {
    if (c.closest('[data-defile-libre],[data-tchat],[data-radix-popper-content-wrapper]') || /^(PRE|TEXTAREA)$/.test(c.tagName)) return false;
    if (!c.clientHeight) return false;
    return c.hasAttribute('data-pages') || /auto|scroll/.test(getComputedStyle(c).overflowY);
  });
}

/* ------------------------------------------------------------- la mesure */

/** Une pile : des enfants tous pareils (les lignes d'une liste, les cases d'une grille). */
const genre = (e: Element) => e.tagName + ' ' + (e.getAttribute('class') || '').split(/\s+/).slice(0, 2).join(' ');
const pile = (e: Element) => e.children.length > 2 && Array.from(e.children).every(x => genre(x) === genre(e.children[0]));

/** Les blocs insecables du cadre, en pixels de mise en page depuis le haut de son contenu. */
function mesurer(c: HTMLElement, place: number) {
  const rc = c.getBoundingClientRect();
  const k = c.offsetHeight ? rc.height / c.offsetHeight || 1 : 1;       // une entree en scene peut etre a l'echelle 0,96
  const zero = rc.top + c.clientTop * k - c.scrollTop * k;
  const blocs: Bloc[] = [];
  let hautColle = 0, basColle = 0, absolu = 0;
  // un ecran qui glisse encore en entrant : son decalage du moment ne compte pas
  const glisse = (s: CSSStyleDeclaration) => { try { return s.transform === 'none' ? 0 : new DOMMatrixReadOnly(s.transform).m42; } catch { return 0; } };
  const visiter = (parent: Element, decal: number) => {
    for (const e of Array.from(parent.children)) {
      if (!(e instanceof HTMLElement)) {
        const r = e.getBoundingClientRect();
        if (r.height > 0 && parent !== c) blocs.push({ el: e as unknown as HTMLElement, haut: (r.top - zero) / k - decal, bas: (r.bottom - zero) / k - decal });
        continue;
      }
      if (e.hasAttribute('data-barre-pages')) continue;
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.position === 'fixed') continue;
      const r = e.getBoundingClientRect(), d = decal + glisse(s), haut = (r.top - zero) / k - d, bas = (r.bottom - zero) / k - d;
      if (s.position === 'absolute') { if (e.textContent?.trim()) absolu = Math.max(absolu, bas); continue; }
      if (s.position === 'sticky') {
        if (s.top !== 'auto') hautColle = Math.max(hautColle, bas - haut); else basColle = Math.max(basColle, bas - haut);
        continue;
      }
      if (s.display === 'contents') { visiter(e, d); continue; }
      if (r.height <= 0) continue;
      const cadreInterne = e.matches(CADRES) && e.scrollHeight > e.clientHeight + JEU;
      const colle = !!e.querySelector('[class*="sticky"]');
      // une section tient d'un seul tenant tant qu'elle ne fait pas l'essentiel d'une page ; une pile de lignes se partage
      const h = bas - haut, entier = h <= place && !!e.querySelector(CADRES);
      if (!cadreInterne && e.children.length && (colle || (!entier && h > place * (pile(e) ? 0.2 : 0.6)))) visiter(e, d);
      else blocs.push({ el: e, haut, bas });
    }
  };
  visiter(c, 0);
  return { blocs, hautColle, basColle, absolu };
}

const deborde = (c: HTMLElement) => c.scrollHeight - c.clientHeight > JEU;

/* ------------------------------------------------------------ les pages */

function decouper(blocs: Bloc[], place: number, depart: number): { debut: number; fin: number }[] {
  const pages: { debut: number; fin: number }[] = [];
  let debut = depart;
  for (let garde = 0; garde < 400; garde++) {
    const limite = debut + place + 0.5;
    const geant = blocs.find(b => b.haut <= debut + 1 && b.bas > limite);
    const reste = blocs.filter(b => b.bas > limite);
    if (!reste.length) { pages.push({ debut, fin: limite }); break; }
    // un bloc plus haut qu'une page (un long texte) : on avance d'un nombre entier de lignes
    let suite = Math.min(...reste.map(b => b.haut));
    if (geant || suite <= debut + 1) {
      const ligne = geant ? parseFloat(getComputedStyle(geant.el).lineHeight) || 0 : 0;
      suite = debut + (ligne > 4 && ligne < place ? Math.floor(place / ligne) * ligne : place * 0.9);
    }
    pages.push({ debut, fin: Math.min(limite, geant ? limite : Math.max(...blocs.filter(b => b.bas <= limite).map(b => b.bas), suite)) });
    debut = suite;
  }
  return pages;
}

function paginer(c: HTMLElement) {
  const st = getComputedStyle(c);
  if (st.position === 'static') c.setAttribute('data-pages-rel', '');
  const margeHaut = parseFloat(st.paddingTop) || 0, margeBas = Math.min(parseFloat(st.paddingBottom) || 0, 44);
  const H = c.clientHeight;
  let m = mesurer(c, H - BARRE_H - margeHaut - margeBas);
  if (!m.blocs.length) return defaire(c);
  const finContenu = Math.max(...m.blocs.map(b => b.bas));
  // seul un halo decoratif depasse : on le coupe, sans barre
  if (finContenu <= H + JEU && m.absolu <= H + JEU) { oublier(c); c.setAttribute('data-pages', '1'); c.scrollTop = 0; return; }

  const T = Math.max(m.hautColle, margeHaut), B = Math.max(m.basColle, margeBas);
  const place = H - T - B - BARRE_H;
  if (place < 44) return defaire(c);            // une boite trop basse pour des pages : elle garde son defilement
  const pages = decouper(m.blocs, place, T);     // la premiere page commence en haut du cadre, marge comprise
  if (pages.length < 2 && finContenu <= H + JEU) return defaire(c);

  const avant = etats.get(c);
  const e: Etat = avant || { barre: creerBarre(c), pages: [], page: 0, blocs: [], repere: null };
  for (const b of e.blocs) b.el.removeAttribute?.('data-hors-page');
  e.blocs = m.blocs;
  e.pages = pages.map((p, i) => ({ ...p, y: Math.max(0, i === 0 ? 0 : p.debut - T) }));
  etats.set(c, e);

  // on reste sur ce qu'on lisait : le champ ou l'on tape, sinon le premier bloc de la page
  const champ = saisie(c);
  const garde = m.blocs.find(b => champ ? b.el.contains(champ) : b.el === e.repere);
  let page = Math.min(e.page, pages.length - 1);
  // un bloc plus haut qu'une page se voit sur plusieurs : tant qu'il est la, on ne revient pas a la premiere
  if (garde && !(garde.haut < e.pages[page].fin - 1 && garde.bas > e.pages[page].debut + 1)) page = pageDe(e, garde.haut + 1);
  c.setAttribute('data-pages', String(pages.length));
  montrer(c, page);
}

const pageDe = (e: Etat, y: number) => {
  let p = 0;
  e.pages.forEach((q, i) => { if (q.debut <= y) p = i; });
  return p;
};

function montrer(c: HTMLElement, page: number) {
  const e = etats.get(c);
  if (!e) return;
  const n = e.pages.length;
  e.page = Math.max(0, Math.min(n - 1, page));
  const p = e.pages[e.page];
  e.repere = null;
  for (const b of e.blocs) {
    const vu = b.bas - b.haut > p.fin - p.debut ? b.bas > p.debut + 1 && b.haut < p.fin - 1 : b.haut >= p.debut - 1 && b.bas <= p.fin + 1;
    if (vu) { b.el.removeAttribute('data-hors-page'); e.repere ||= b.el; } else b.el.setAttribute('data-hors-page', '');
  }
  const st = getComputedStyle(c);
  const colle = c.querySelector(':scope [class*="sticky bottom-0"]') as HTMLElement | null;
  const bas = Math.max(colle?.offsetHeight || 0, Math.min(parseFloat(st.paddingBottom) || 0, 44));
  if (c.lastElementChild !== e.barre) c.appendChild(e.barre);
  // la barre est posee avant scrollTop : son fond donne a la derniere page la place de monter, et garde au cadre
  // la meme hauteur sur toutes les pages (un tchat prend un fil qui change de hauteur pour un message qui arrive)
  const haut = p.y + c.clientHeight - bas - BARRE_H;
  e.barre.style.top = `${haut}px`;
  (e.barre.querySelector('[data-fond]') as HTMLElement).style.top = `${e.pages[n - 1].y + c.clientHeight - 1 - haut}px`;
  const cale = e.barre.querySelector('[data-cale]') as HTMLElement;
  cale.style.height = `${bas}px`;
  c.scrollTop = p.y;
  (e.barre.querySelector('[data-num]') as HTMLElement).textContent = `${e.page + 1} / ${n}`;
  const loin = n > 12;
  // la croix de l'ecran est restee sur la premiere page : la barre en tient une
  (e.barre.querySelector('[data-ferme]') as HTMLElement).style.display = croix(c) ? '' : 'none';
  for (const b of Array.from(e.barre.querySelectorAll<HTMLButtonElement>('button[data-pas]'))) {
    const pas = Number(b.dataset.pas);
    b.style.display = Math.abs(pas) > 1 && !loin ? 'none' : '';
    b.disabled = pas < 0 ? e.page === 0 : e.page === n - 1;
  }
}

/** Le bouton qui ferme cet ecran, s'il est sur une autre page. */
function croix(c: HTMLElement): HTMLElement | null {
  const b = c.querySelector<HTMLElement>('button[aria-label="Fermer"],button[aria-label="Close"],button:has(> img[src*="cross"]),button:has(> svg.lucide-x)');
  return b?.closest('[data-hors-page]') ? b : null;
}

function creerBarre(c: HTMLElement): HTMLElement {
  const fr = langue() !== 'en';
  const barre = document.createElement('div');
  barre.setAttribute('data-barre-pages', '');
  barre.setAttribute('role', 'group');
  barre.setAttribute('aria-label', 'Pages');
  const bouton = (pas: number, signe: string, nom: string) =>
    `<button type="button" data-pas="${pas}" aria-label="${nom}">${signe}</button>`;
  barre.innerHTML = `<div data-rang>${
    bouton(-10, '«', fr ? 'Dix pages avant' : 'Ten pages back')}${
    bouton(-1, '‹', fr ? 'Page précédente' : 'Previous page')}<span data-num aria-live="polite"></span>${
    bouton(1, '›', fr ? 'Page suivante' : 'Next page')}${
    bouton(10, '»', fr ? 'Dix pages après' : 'Ten pages on')}<button type="button" data-ferme aria-label="${fr ? 'Fermer' : 'Close'}">✕</button></div><div data-cale></div><div data-fond></div>`;
  // Le geste s'arrete ici : derriere la barre, un voile se ferme au toucher et l'accueil change de jeu au balayage.
  for (const t of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend'] as const) {
    barre.addEventListener(t, ev => {
      ev.stopPropagation();
      const b = t === 'click' ? (ev.target as HTMLElement).closest('button') : null;
      if (b?.hasAttribute('data-ferme')) croix(c)?.click();
      else if (b) montrer(c, (etats.get(c)?.page ?? 0) + Number(b.dataset.pas));
    });
  }
  return barre;
}

/* ------------------------------------------------------- poser et retirer */

function oublier(c: HTMLElement) {
  const e = etats.get(c);
  if (!e) return;
  e.barre.remove();
  for (const b of e.blocs) b.el.removeAttribute('data-hors-page');
  etats.delete(c);
}
function defaire(c: HTMLElement) {
  oublier(c);
  c.removeAttribute('data-pages'); c.removeAttribute('data-pages-rel');
}
function dezoomer(c: HTMLElement) {
  for (const x of zoomes.get(c) || []) x.style.zoom = '';
  zoomes.delete(c);
}

function ranger(c: HTMLElement) {
  const e = etats.get(c), y = c.scrollTop;
  // tout se mesure sans nos propres traces ; rien n'est dessine entre-temps
  if (e) e.barre.style.display = 'none';
  const tape = !!saisie(c);
  if (!tape) dezoomer(c);
  c.setAttribute('data-pages', c.getAttribute('data-pages') || '1');

  const listes = c.hasAttribute('data-tient') && !deborde(c) ? [] : (Array.from(c.querySelectorAll(CADRES)) as HTMLElement[])
    .filter(l => !l.closest('[data-defile-libre]') && l.scrollHeight > l.clientHeight + JEU && l.clientHeight > 0);
  for (const l of listes) {
    const trop = Math.max(0, c.scrollHeight - c.clientHeight), fin = l.hasAttribute('data-tchat');
    if (l.offsetHeight - trop < LISTE_BIEN && !fin && !c.hasAttribute('data-tient')) {
      defaire(l); dezoomer(l);
      forcer(l, { maxHeight: 'none', height: 'auto', overflow: 'visible', flex: 'none' });
      depliees.add(l);
    } else if (trop > JEU && l.clientHeight > LISTE_MIN) {
      forcer(l, { maxHeight: `${Math.max(LISTE_MIN, l.offsetHeight - trop)}px`, minHeight: '0px' });
      cedes.add(l);
    }
  }
  if (deborde(c) && !tape && !c.hasAttribute('data-tient') && c.scrollHeight < c.clientHeight * 1.45) {
    const enfants = (Array.from(c.children) as HTMLElement[]).filter(x =>
      !x.hasAttribute('data-barre-pages') && x.style && !/absolute|fixed/.test(getComputedStyle(x).position));
    let tient = false;
    for (let z = 0.97; z >= ZOOM_MIN - 0.001 && !tient; z -= 0.03) {
      for (const x of enfants) x.style.zoom = z.toFixed(2);
      tient = !deborde(c);
    }
    zoomes.set(c, enfants);
    if (!tient) dezoomer(c);
  }
  // des pages de toute facon : les listes reprennent leur hauteur, et un tchat y gagne une demi-page
  if (deborde(c)) for (const l of cedes) if (c !== l && c.contains(l)) {
    const demi = `${Math.round(c.clientHeight * 0.5)}px`;
    forcer(l, l.hasAttribute('data-tchat') ? { maxHeight: demi, height: demi } : {});
  }
  if (e) e.barre.style.display = '';
  if (e ? contenuDeborde(c, e) : deborde(c)) paginer(c);
  else { defaire(c); if (y && c.scrollTop !== y) c.scrollTop = y; }
}
function contenuDeborde(c: HTMLElement, e: Etat) {
  e.barre.style.display = 'none';
  const d = deborde(c);
  e.barre.style.display = '';
  return d;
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

function passer(pose = false) {
  prevu = 0; depuis = 0;
  const tous = tout, vus = new Set(bouges);
  const aRevoir = (c: Element) => tous || vus.has(racine(c)!);
  tout = false; bouges.clear();
  if (!pose) {
    confirmeTout ||= tous; for (const r of vus) aConfirmer.add(r);
    clearTimeout(confirme);
    confirme = window.setTimeout(() => {
      tout ||= confirmeTout; for (const r of aConfirmer) bouges.add(r);
      confirmeTout = false; aConfirmer.clear();
      passer(true);
    }, 550);
  }
  for (const c of [...etats.keys()]) if (!c.isConnected) { etats.delete(c); zoomes.delete(c); }
  // une conversation change de hauteur en route : on releve ou l'on lisait, le bas du fil sinon la ligne, et on y revient
  const fils = (Array.from(document.querySelectorAll('[data-tchat]')) as HTMLElement[])
    .map(f => ({ f, y: f.scrollTop, bas: f.scrollHeight - f.scrollTop - f.clientHeight < 24 }));
  for (const [l, avant] of forcees) if (!l.isConnected || aRevoir(l)) {
    Object.assign(l.style, avant);
    forcees.delete(l); cedes.delete(l); depliees.delete(l);
  }
  // de l'exterieur vers l'interieur : l'ecran dit d'abord a ses listes la hauteur qui leur reste
  for (const c of cadres()) {
    if (depliees.has(c) || !aRevoir(c)) continue;
    try { ranger(c); } catch { defaire(c); dezoomer(c); }
    if (!connus.has(c)) { connus.add(c); taille?.observe(c); }
    for (const x of Array.from(c.children)) if (!connus.has(x) && !x.hasAttribute('data-barre-pages')) { connus.add(x); taille?.observe(x); }
  }
  for (const { f, y, bas } of fils) {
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

/* -------------------------------------------------------- les commandes */

/** Le cadre a pages sous le doigt qui peut encore tourner dans ce sens, du plus proche au plus large. */
function tournable(de: EventTarget | null, pas: number): HTMLElement | null {
  // le doigt qui remonte une conversation ne tourne pas la page de l'ecran autour
  const fil = de instanceof Element ? de.closest('[data-tchat]') : null;
  if (fil && fil.scrollHeight > fil.clientHeight + JEU) return null;
  for (let n = de instanceof Element ? de.closest('[data-pages]') : null; n; n = n.parentElement?.closest('[data-pages]') || null) {
    const e = etats.get(n as HTMLElement);
    if (e && (pas > 0 ? e.page < e.pages.length - 1 : e.page > 0)) return n as HTMLElement;
  }
  return null;
}
const tourner = (de: EventTarget | null, pas: number) => {
  const c = tournable(de, pas);
  if (c) montrer(c, etats.get(c)!.page + pas);
  return !!c;
};

export function brancherSansDefiler(lang: () => string) {
  langue = lang;
  // seul compte ce qui bouge dans un cadre : le reste (un chrono, un halo) ne remesure rien
  const dedans = (n: EventTarget | null) => n instanceof Element && !!n.closest(CADRES);
  new MutationObserver(ms => {
    const barre = (n: Node) => n instanceof HTMLElement && n.hasAttribute('data-barre-pages');
    const ou: Element[] = [];
    let neuf = false;
    for (const m of ms) if (!(m.target as Element).closest?.('[data-barre-pages]')) for (const n of [...Array.from(m.addedNodes), ...Array.from(m.removedNodes)]) {
      if (barre(n)) continue;
      if (dedans(m.target)) ou.push(m.target as Element);
      if (n instanceof HTMLElement && n.isConnected && (n.matches(CADRES) || n.querySelector(CADRES))) neuf = true;
    }
    if (neuf) planifier(true); else if (ou.length) planifier(false, ...ou);
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', () => planifier());
  // les polices et les images changent les hauteurs apres coup
  document.fonts?.ready.then(() => planifier()).catch(() => { /* sans */ });
  window.addEventListener('load', e => { if (dedans(e.target)) planifier(false, e.target as Element); }, true);

  // LE DOIGT : le geste d'avant marche toujours, mais il tourne une page entiere.
  let x0 = 0, y0 = 0, tourne = -1e9, cible: EventTarget | null = null;
  window.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; cible = e.pointerType === 'mouse' ? null : e.target; }, { capture: true, passive: true });
  window.addEventListener('pointerup', e => {
    const dx = e.clientX - x0, dy = e.clientY - y0, de = cible;
    cible = null;
    if (de && Math.abs(dy) > 45 && Math.abs(dy) > Math.abs(dx) * 1.5 && tourner(de, dy < 0 ? 1 : -1)) tourne = e.timeStamp;
  }, { capture: true, passive: true });
  // le doigt qui tourne la page n'appuie pas sur le bouton ou il se leve
  window.addEventListener('click', e => {
    if (e.isTrusted && e.timeStamp - tourne < 250) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  let roue = 0;
  window.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) < 8 || e.timeStamp - roue < 380) return;
    if (tourner(e.target, e.deltaY > 0 ? 1 : -1)) roue = e.timeStamp;
  }, { passive: true });
  window.addEventListener('keydown', e => {
    if (e.key !== 'PageDown' && e.key !== 'PageUp') return;
    const tous = [...etats.keys()].filter(c => c.isConnected);
    if (tous.length && tourner(document.activeElement?.closest('[data-pages]') || tous[tous.length - 1], e.key === 'PageDown' ? 1 : -1)) e.preventDefault();
  });

  // Quelqu'un d'autre a fait defiler (« ma place », le tchat qui descend, la manette) : on va a cette page.
  const attente = new Map<HTMLElement, number>();
  document.addEventListener('scroll', ev => {
    const c = ev.target as HTMLElement, e = etats.get(c);
    if (!e || Math.abs(c.scrollTop - e.pages[e.page].y) <= 2) return;
    clearTimeout(attente.get(c));
    attente.set(c, window.setTimeout(() => {
      attente.delete(c);
      const s = etats.get(c);
      if (!s || !c.isConnected || Math.abs(c.scrollTop - s.pages[s.page].y) <= 2) return;
      const auBout = c.scrollTop + c.clientHeight >= c.scrollHeight - 4;
      montrer(c, auBout ? s.pages.length - 1 : pageDe(s, c.scrollTop + c.clientHeight / 2));
    }, 80));
  }, { capture: true, passive: true });
  planifier(true);
}
