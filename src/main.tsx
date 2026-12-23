import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';

import App from './App';
import { ErrorBoundary, rechargerUneFois } from '@/components/error-boundary';
import { brancherAcces, brancherSignet } from '@/game/canal';
import { prendreCleOfficielleDepuisUrl } from '@/game/tchat-officiel';
import { brancherHauteurFigee } from '@/lib/hauteur-figee';
import { restaurerIdentifiants } from '@/game/identifiants-natifs';
import { brancherManette } from '@/game/manette';
import { brancherSansDefiler } from '@/game/sans-defiler';
import { SprinterApp } from '@/game/engine';

import './index.css';

// Le signet de lecture D1, en premier — donc en enveloppe INTERIEURE, avec le
// code d'acces par-dessus. L'ordre n'est pas indifferent : ainsi la reponse
// repasse par l'enveloppe du signet en remontant, et c'est la qu'on le lit.
brancherSignet();

// Avant tout le reste : sur le canal de test, aucune requete ne doit partir
// sans son code d'acces — sinon elle atterrirait dans la base de production.
// Sans effet en production, ou la fonction se reduit a un retour immediat.
brancherAcces();

// Les variantes `court:` et `serre:` lisent des classes posees sur <html>, figees
// pendant une saisie : le clavier ne doit pas faire basculer la mise en page.
brancherHauteurFigee();

// La manette, sur PC comme dans l'appli (manette.ts) : rien ne tourne tant
// qu'aucune n'est branchee.
brancherManette();

// Rien ne defile dans le jeu : ce qui deborde se resserre, ou se lit par pages (sans-defiler.ts).
brancherSansDefiler(() => SprinterApp.N.getLang());

// La cle du compte SprinterGame dans le tchat du duel, si l'adresse la porte
// (tchat-officiel.ts) : lue et retiree de l'adresse avant tout le reste.
prendreCleOfficielleDepuisUrl();

// Vite signale lui-meme un morceau introuvable avant que React ne le voie :
// on recharge des ce moment-la (voir error-boundary.tsx).
window.addEventListener('vite:preloadError', event => {
  if (rechargerUneFois()) event.preventDefault();
});

// Service worker : rend le jeu installable sur le telephone, et jouable hors
// ligne. Enregistre apres le chargement pour ne pas disputer la bande passante
// a la premiere image. Sans lui, Chrome ne propose jamais l'installation.
// (localhost est un contexte securise au meme titre que https : sans cela on
// ne pourrait rien verifier avant la mise en ligne)
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(() => { /* refuse ou indisponible : le jeu marche sans */ });
  });
}

// Dans l'appli : les identifiants reviennent du stockage natif avant le premier
// rendu (identifiants-natifs.ts). Sur le site, la promesse est deja resolue.
// Plafond d'1,5 s : un pont natif muet ne doit jamais laisser l'ecran noir.
void Promise.race([restaurerIdentifiants(), new Promise(r => setTimeout(r, 1500))]).finally(() => createRoot(document.getElementById('root')!, {
  // Keeps caught errors off reportError(), which would raise the dev overlay.
  onCaughtError: (error, errorInfo) => {
    console.error(error, errorInfo.componentStack);
  },
}).render(
  <ErrorBoundary>
    {/* « reduire les animations » est un reglage systeme, et le respecter ne
        peut pas dependre du soin apporte a chaque ecran. Pose ici, il vide de
        leur mouvement les deplacements et les changements de taille de tout le
        jeu, et laisse passer les fondus : l'interface reste lisible, elle
        cesse simplement de bouger. */}
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </ErrorBoundary>,
));
