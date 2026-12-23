import React, { Suspense, lazy, useEffect } from 'react';
import '@/game/sauts-mots.js'; // les mots des sauts, hors de la table commune
import { allerAu } from '@/game/mondes';
import { HAUTEUR_OUVERTE } from '@/game/canal';
import { Longueur } from './Longueur';
import { finirSaut, lancerSaut, usePartieSaut } from '@/game/sauts-partie';

// L'ECRAN DU SAUT EN HAUTEUR, A LA DEMANDE. La longueur et le triple sont
// ouverts a tout le monde depuis le 2/12/2026, et ce morceau part donc en
// production ; la hauteur, elle, reste fermee (canal.ts, HAUTEUR_OUVERTE).
// Importe en dur, son ecran, son jeu et son rendu seraient partis avec.
// Derriere le drapeau et `@__PURE__`, comme Jumper dans Mondes.tsx, ils
// sortent du build public.
const Hauteur = HAUTEUR_OUVERTE
  ? /* @__PURE__ */ lazy(() => import('./Hauteur').then(m => ({ default: m.Hauteur })))
  : null;

/**
 * LES CONCOURS DE JUMPER.
 *
 * Depuis le 9/12/2026 l'accueil de Jumper est celui de Sprinter, dedie aux
 * sauts (TitleScreen.tsx et MenuSauts.tsx ; l'auteur : « je veux le meme menu
 * mais dedie a Jumpers »). Ce composant ne pose plus que le concours lance
 * depuis ce menu (game/sauts-partie.ts), et ramene a Sprinter par la touche
 * retour du telephone.
 */
export function Jumper() {
  const partie = usePartieSaut();
  useEffect(() => {
    const sortir = () => { if (partie) finirSaut(); else allerAu('sprinter'); };
    window.addEventListener('popstate', sortir);
    return () => window.removeEventListener('popstate', sortir);
  }, [partie]);
  // en quittant le monde, un concours ouvert se ferme avec lui
  useEffect(() => () => finirSaut(), []);

  if (!partie) return null;
  const props = {
    key: partie.n, etape: partie.etape, carriere: partie.carriere, onQuitter: finirSaut,
    onSuivant: () => lancerSaut(partie.etape + 1, partie.carriere, partie.epreuve, partie.stade),
    onRejouer: () => lancerSaut(partie.etape, partie.carriere, partie.epreuve, partie.stade),
    onCarriere: () => lancerSaut(0, true, partie.epreuve),
  };
  return partie.epreuve === 'hauteur'
    ? (Hauteur ? <Suspense fallback={null}><Hauteur {...props} /></Suspense> : null)
    : <Longueur epreuve={partie.epreuve as 'longueur' | 'triple'} {...props} />;
}
