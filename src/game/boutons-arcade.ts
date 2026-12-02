// LES BOUTONS D'ARCADE, PARTOUT (l'auteur, 30/11/2026) : « il y a du son que sur l'arène des
// duels, les autres boutons n'ont pas de son de sélection, de validation et pas de
// clignotement — suis la logique de l'arène des duels ».
//
// La logique de l'arène (screens/arene/PoulsDuels.tsx), appliquée a tous les boutons du jeu
// depuis un seul endroit plutot que bouton par bouton :
//
//   - SELECTION (ouvrir, choisir, naviguer) : le « credit » d'arcade (sonArene), une vibration
//     courte, un eclair blanc bref. L'action part tout de suite.
//   - VALIDATION (le gros bouton principal : COMMENCER, LANCER, ETAPE SUIVANTE...) : le
//     « FIGHT » (sonDefi), une vibration plus franche, trois clignotements (360 ms), PUIS
//     l'action — exactement comme l'epee des duels.
//
// QUI EST UNE VALIDATION. Les boutons principaux du jeu partagent un seul style : fond
// `bg-primary` et relief `border-b-4` (COMMENCER, ETAPE SUIVANTE, LANCER LE ONE SHOT...). Ce
// style EST la validation ; tout autre bouton est une selection. Un bouton peut le dire
// lui-meme, ou un de ses parents, avec `data-son` :
//   - "valider" / "choisir" : force le genre ;
//   - "propre" : le bouton joue deja son propre son (l'arene, les epreuves) — on n'ajoute rien ;
//   - "aucun"  : silence.
//
// JAMAIS PENDANT LA COURSE : un bouton touche en course (« passer l'apres-ligne ») reste muet,
// le son de la course passe avant. Le son coupe par le joueur coupe aussi ceux-ci (`sfx`).
//
// LE CLIC RETARDE. Pour clignoter avant d'agir, le premier clic est arrete a la capture sur le
// document — avant que React ne le voie — puis rejoue a la fin du clignotement. Le deblocage
// du son (sprinter-app.js, guetterLePremierGeste) ecoute la fenetre en capture : il passe
// avant, le premier geste reveille toujours l'audio. « Reduire les animations » supprime le
// delai : le son, la vibration, et l'action tout de suite.

import { SprinterApp, buzz } from './engine';
import { sonArene, sonDefi } from './ui-son';

/** Duree du clignotement (index.css, .clignote-arcade : 3 x 0,12 s). */
const CLIGNOTEMENT_MS = 360;
const EN_COURSE = new Set(['race', 'count', 'falseout']);

type Genre = 'valider' | 'choisir' | null;

function reglage(el: Element): string | null {
  const porteur = el.closest('[data-son]') as HTMLElement | null;
  return porteur ? porteur.dataset.son || null : null;
}

/** Le genre d'un bouton, ou null s'il ne doit rien jouer. */
export function genreDuBouton(el: HTMLElement, etat?: string): Genre {
  if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return null;
  const r = reglage(el);
  if (r === 'propre' || r === 'aucun') return null;
  if (etat && EN_COURSE.has(etat)) return null;
  if (r === 'valider' || r === 'choisir') return r;
  const c = el.classList;
  return c.contains('bg-primary') && c.contains('border-b-4') ? 'valider' : 'choisir';
}

function reduit(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/*
 * L'ECLAIR ET LE CLIGNOTEMENT, PAR L'API D'ANIMATION. Une classe CSS ajoutee a la main ne
 * tient pas : React reecrit `className` des que le bouton change d'etat (un onglet qui devient
 * actif, au clic justement) et l'efface. `el.animate` ne touche pas aux attributs.
 * Memes valeurs que index.css (.clignote-arcade : 3 x 0,12 s ; l'eclair de l'arene : 0,28 s).
 */
function eclair(el: HTMLElement) {
  try {
    el.animate([{ filter: 'brightness(1.9)' }, { filter: 'brightness(1)' }],
      { duration: 280, easing: 'ease-out' });
  } catch { /* navigateur sans animations : rien */ }
}
function clignoter(el: HTMLElement) {
  try {
    el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0.15, offset: 0.5 }, { opacity: 0.15 }],
      { duration: 120, iterations: 3 });
  } catch { /* rien */ }
}

/** Les boutons dont le clic rejoue apres le clignotement : on le laisse passer. */
const rejoues = new WeakSet<HTMLElement>();
const enCours = new WeakSet<HTMLElement>();

function surClic(e: MouseEvent) {
  const cible = e.target as Element | null;
  const el = cible && (cible.closest('button, [role="button"]') as HTMLElement | null);
  if (!el) return;
  if (rejoues.has(el)) { rejoues.delete(el); return; }
  if (enCours.has(el)) { e.preventDefault(); e.stopImmediatePropagation(); return; }

  let etat: string | undefined;
  try { etat = (SprinterApp as any).G?.state; } catch { etat = undefined; }
  const genre = genreDuBouton(el, etat);
  if (!genre) return;

  if (genre === 'choisir') {
    sonArene(); buzz(12);
    if (!reduit()) eclair(el);
    return;
  }

  sonDefi(); buzz(22);
  if (reduit()) return;
  // Le clic attend la fin du clignotement, puis repart tel quel.
  e.preventDefault(); e.stopImmediatePropagation();
  enCours.add(el);
  clignoter(el);
  setTimeout(() => {
    enCours.delete(el);
    if (!el.isConnected || (el as HTMLButtonElement).disabled) return;
    rejoues.add(el);
    el.click();
  }, CLIGNOTEMENT_MS);
}

let branche = false;
/** A appeler une fois, au demarrage de l'application. */
export function brancherBoutonsArcade() {
  if (branche || typeof document === 'undefined') return;
  branche = true;
  document.addEventListener('click', surClic, true);
}
