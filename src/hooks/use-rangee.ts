import { useEffect, useRef } from 'react';

/**
 * UNE RANGEE QUI GLISSE DE COTE (les distances d'un classement, les noms des conversations) montre toujours celui
 * qui est choisi : ouverte sur « 400 M EN SALLE », elle n'affichait que les premiers, et rien ne disait lequel l'etait.
 * On deplace la rangee seule, jamais l'ecran autour. Le choisi porte `aria-selected` ou `aria-pressed`.
 */
export function useRangee(choisi: unknown) {
  const rangee = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const r = rangee.current;
    const c = r?.querySelector<HTMLElement>('[aria-selected="true"],[aria-pressed="true"]');
    if (!r || !c) return;
    const a = r.getBoundingClientRect(), b = c.getBoundingClientRect();
    if (b.left < a.left) r.scrollLeft -= a.left - b.left + 24;
    else if (b.right > a.right) r.scrollLeft += b.right - a.right + 24;
  }, [choisi]);
  return rangee;
}
