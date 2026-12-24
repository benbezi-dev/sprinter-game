// CE QUI BOUGE DERRIERE LES TROIS CARTES DU CHOIX DE CARRIERE (Legende.tsx, CarriereAthlete.tsx) — cartes-carriere.css.
import React from 'react';
import './cartes-carriere.css';

const style = (v: Record<string, string>) => v as React.CSSProperties;

/** Le reflet qui traverse la carte. */
export const Reflet = ({ couleur }: { couleur?: string }) =>
  <span aria-hidden className="mc-reflet" style={couleur ? style({ '--reflet': couleur }) : undefined} />;

/** Des traits de vitesse, au ras des bords : jamais derriere les mots, ils les barreraient. */
const TRAITS = [[5, 130, 2.6, 0], [12, 80, 1.9, .8], [87, 95, 2.2, .3], [94, 170, 3.1, 1.5]];
export const Couloirs = ({ couleur, force = '.42' }: { couleur?: string; force?: string }) => (
  <span aria-hidden className="mc-couloirs" style={style({ '--o': force, ...(couleur ? { '--trait': couleur } : {}) })}>
    {TRAITS.map(([y, l, d, r]) => <i key={y} style={style({ '--y': `${y}%`, '--l': `${l}px`, '--d': `${d}s`, '--r': `${-r}s` })} />)}
  </span>
);

/** Des grains de lumiere qui montent, derriere l'icone et la fleche seulement (le texte reste net). */
const GRAINS = [[2, 4, 4.2, 0, 6], [6, 3, 5.4, 2.1, -5], [10, 5, 4.8, 3.4, 5], [14, 3, 6, 1.2, -8], [86, 4, 5, 4.1, 6], [91, 3, 4.4, 2.7, -4], [96, 4, 5.8, .6, 4]];
export const Grains = ({ couleur }: { couleur?: string }) => (
  <>
    {GRAINS.map(([x, t, d, r, dx]) => <span key={x} aria-hidden className="mc-grain"
      style={style({ '--x': `${x}%`, '--t': `${t}px`, '--d': `${d}s`, '--r': `${-r}s`, '--dx': `${dx}px`, ...(couleur ? { '--grain': couleur } : {}) })} />)}
  </>
);
