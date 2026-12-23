import { useEffect, useRef } from 'react';
import type { Direction } from '@/game/mondes';

/**
 * Le geste qui fait passer d'un jeu a l'autre.
 *
 * Trois directions depuis l'accueil : vers le bas les haies, a droite les
 * sauts, a gauche les lancers. Le geste doit cohabiter avec le defilement de
 * l'ecran, et c'est tout le probleme — un accueil qui bascule de jeu des qu'on
 * fait glisser la page serait insupportable.
 *
 * Deux regles le rendent vivable :
 *
 * 1. L'HORIZONTAL DOIT ETRE FRANCHEMENT HORIZONTAL. On compare les deux axes :
 *    si le doigt a bouge autant en hauteur qu'en largeur, c'est qu'il lisait la
 *    page, et on ne bascule pas.
 * 2. LE BAS SE PREND AU BOUT DU ROULEAU. On ne quitte l'accueil vers les haies
 *    qu'en tirant ENCORE alors que la page est deja au bout. C'est le geste du
 *    « tirer pour rafraichir », a l'envers : il ne peut pas se declencher par
 *    accident au milieu d'une lecture, parce qu'au milieu il reste de la page a
 *    faire defiler.
 */

/** Combien de pixels pour que le geste compte. */
const SEUIL = 90;
/** Combien de fois plus horizontal que vertical pour valider un cote. */
const FRANCHISE = 1.7;
/** Marge de tolerance sur le bas du rouleau, en pixels. */
const BOUT = 4;

export function useGesteMondes(
  cible: React.RefObject<HTMLElement | null>,
  onGeste: (d: Direction) => void,
  actif = true,
  // Ce qui defile, quand ce n'est pas la cible elle-meme. Sur l'accueil, le
  // doigt se pose partout mais seul le menu defile : c'est lui qui dit si l'on
  // est au bout.
  defilant?: React.RefObject<HTMLElement | null>,
) {
  // La fonction change a chaque rendu ; les ecouteurs, non. Sans cela on les
  // decroche et on les raccroche a chaque image, ce qui n'est pas faux mais
  // qui est du travail pour rien — et une occasion de perdre un geste en
  // cours pile au moment ou l'on rebranche.
  const fn = useRef(onGeste);
  fn.current = onGeste;

  useEffect(() => {
    const el = cible.current;
    if (!el || !actif) return;

    let x0 = 0, y0 = 0, suit = false, auBout = false, deCote = true;

    const debut = (cible: EventTarget | null, x: number, y: number) => {
      // Un ecran ouvert par-dessus l'accueil (la Treve de Noel) est range dedans : le doigt y lit, il ne change pas
      // de jeu.
      const dessus = cible instanceof Element ? cible.closest('.fixed') : null;
      if (dessus && dessus !== el && el.contains(dessus)) { suit = false; return; }
      x0 = x; y0 = y; suit = true;
      // On note si l'on part du bas : c'est la condition du geste vers les
      // haies, et elle se juge au DEBUT du geste. La juger a la fin laisserait
      // passer un defilement rapide qui atteint le bout en route.
      const r = defilant?.current || el;
      auBout = r.scrollTop + r.clientHeight >= r.scrollHeight - BOUT;
      // CE QUI GLISSE SOUS LE DOIGT GARDE LE DOIGT (23/12/2026) : une rangee d'onglets qui defile de cote ne change pas
      // de jeu, et une liste posee dans le menu n'ouvre les haies que lue jusqu'au bout.
      deCote = true;
      for (let n = cible instanceof Element ? cible : null; n && n !== el; n = n.parentElement) {
        const large = n.scrollWidth > n.clientWidth + BOUT, haut = n !== r && n.scrollHeight > n.clientHeight + BOUT;
        if (!large && !haut) continue;
        const st = getComputedStyle(n);
        if (large && /auto|scroll/.test(st.overflowX)) deCote = false;
        if (haut && /auto|scroll/.test(st.overflowY) && n.scrollTop + n.clientHeight < n.scrollHeight - BOUT) auBout = false;
      }
    };

    const fin = (x: number, y: number) => {
      if (!suit) return;
      suit = false;
      const dx = x - x0, dy = y - y0;
      const ax = Math.abs(dx), ay = Math.abs(dy);

      if (deCote && ax > SEUIL && ax > ay * FRANCHISE) {
        // Le doigt va a gauche : le monde de droite entre. C'est le sens des
        // pages, pas celui du doigt — on pousse l'accueil pour decouvrir ce
        // qu'il y a a cote.
        fn.current(dx < 0 ? 'droite' : 'gauche');
        return;
      }
      // Doigt vers le haut, depuis le bas de la page : on tire pour voir
      // dessous.
      if (auBout && dy < -SEUIL && ay > ax * FRANCHISE) fn.current('bas');
    };

    // LE DOIGT SE SUIT AUX EVENEMENTS `touch`, PAS AUX `pointer` (22/12/2026). Le menu est un cadre qui peut
    // defiler : des que le doigt y glisse, le navigateur prend le geste et envoie `pointercancel`, meme quand il n'y a
    // rien a defiler. Le geste ne marchait donc que pose sur les coureurs, jamais sur le menu qui remplit l'ecran.
    // `touchend`, lui, arrive toujours. Un deuxieme doigt annule : c'est un pincement.
    const poser = (e: TouchEvent) => {
      if (e.touches.length > 1) { suit = false; return; }
      debut(e.target, e.touches[0].clientX, e.touches[0].clientY);
    };
    const lever = (e: TouchEvent) => { const t = e.changedTouches[0]; if (t) fin(t.clientX, t.clientY); };
    const annuler = () => { suit = false; };
    // la souris et le stylet, eux, ne font pas defiler en glissant
    const appuyer = (e: PointerEvent) => { if (e.pointerType !== 'touch') debut(e.target, e.clientX, e.clientY); };
    const relacher = (e: PointerEvent) => { if (e.pointerType !== 'touch') fin(e.clientX, e.clientY); };

    const passif = { passive: true } as const;
    el.addEventListener('touchstart', poser, passif);
    el.addEventListener('touchend', lever, passif);
    el.addEventListener('touchcancel', annuler, passif);
    el.addEventListener('pointerdown', appuyer);
    el.addEventListener('pointerup', relacher);
    return () => {
      el.removeEventListener('touchstart', poser);
      el.removeEventListener('touchend', lever);
      el.removeEventListener('touchcancel', annuler);
      el.removeEventListener('pointerdown', appuyer);
      el.removeEventListener('pointerup', relacher);
    };
  }, [cible, actif, defilant]);
}
