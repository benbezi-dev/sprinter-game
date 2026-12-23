import React, { Suspense, lazy, useEffect, useLayoutEffect } from 'react';
import '@/game/sauts-mots.js'; // les mots des sauts, hors de la table commune
import { allerAu } from '@/game/mondes';
import { HAUTEUR_OUVERTE } from '@/game/canal';
import { Longueur } from './Longueur';
import { finirSaut, lancerSaut, useEpreuveSaut, usePartieSaut } from '@/game/sauts-partie';
import { brancherSautoir } from '@/game/scene-accueil';
import { creerSceneSauts } from '@/game/scene-sauts.js';
import { useAnimationsReduites } from '@/lib/mouvement';

const FantomeSaut = lazy(() => import('./FantomeSaut'));
const ConcoursDirect = lazy(() => import('./ConcoursDirect'));

function FondJumper() {
  const epreuve = useEpreuveSaut();
  const reduit = useAnimationsReduites();
  useLayoutEffect(() => {
    if (HAUTEUR_OUVERTE && epreuve === 'hauteur') {
      let actif = true;
      let retirer: (() => void) | undefined;
      void import('@/game/scene-hauteur.js').then(({ creerSceneHauteur }) => {
        if (actif) retirer = brancherSautoir(creerSceneHauteur(reduit));
      });
      return () => { actif = false; retirer?.(); };
    }
    return brancherSautoir(creerSceneSauts(epreuve, reduit));
  }, [epreuve, reduit]);
  return null;
}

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
 * mais dedie a Jumpers »). Le fond animé laisse la place au concours lancé
 * depuis ce menu (game/sauts-partie.ts).
 */
export function Jumper() {
  const partie = usePartieSaut();
  useEffect(() => {
    if (partie?.direct || partie?.fantome) return;
    const sortir = () => { if (partie) finirSaut(); else allerAu('sprinter'); };
    window.addEventListener('popstate', sortir);
    return () => window.removeEventListener('popstate', sortir);
  }, [partie]);
  // en quittant le monde, un concours ouvert se ferme avec lui
  useEffect(() => () => finirSaut(), []);

  if (!partie) return <FondJumper />;
  if (partie.fantome) return <Suspense fallback={null}><FantomeSaut onQuitter={finirSaut} /></Suspense>;
  if (partie.direct) return <Suspense fallback={null}><ConcoursDirect key={partie.n} onQuitter={finirSaut} /></Suspense>;
  const props = {
    key: partie.n, duel: partie.duel, etape: partie.etape, carriere: partie.carriere, parcours: partie.parcours, onQuitter: finirSaut,
    onSuivant: () => lancerSaut(partie.etape + 1, partie.carriere, partie.epreuve, undefined, partie.parcours, partie.stade),
    onRejouer: () => lancerSaut(partie.etape, partie.carriere, partie.epreuve, undefined, undefined, partie.stade),
    onCarriere: () => lancerSaut(0, true, partie.epreuve),
  };
  return partie.epreuve === 'hauteur'
    ? (Hauteur ? <Suspense fallback={null}><Hauteur {...props}
        onReprendre={() => lancerSaut(partie.etape, partie.carriere, partie.epreuve, undefined, partie.parcours, partie.stade)} /></Suspense> : null)
    : <Longueur epreuve={partie.epreuve as 'longueur' | 'triple'} {...props} />;
}
