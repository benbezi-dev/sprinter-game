# Travail en cours à reprendre (12/12/2026)

Branche : `claude/sweet-johnson-qelwdw`. Rien n'est fusionné dans `main`.

## 1. Fait, non vérifié visuellement — le sélecteur des autres jeux
Demande : « Mets Jumper, Hurdlers et Thrower plus en valeur, indique aussi la
navigation entre chaque jeu ».
- `src/components/screens/SelecteurJeux.tsx` (nouveau) : `SelecteurJeux` (3 tuiles
  colorées THROWER / HURDLERS / JUMPER, pictogramme, « à gauche / en bas / à
  droite », flèche animée, ligne « LES AUTRES JEUX · touche ou glisse ») et
  `RetourSprinter` (pastille SPRINTER + geste du retour, depuis Hurdlers et Jumper).
- `TitleScreen.tsx` : remplace les trois liens de 9 px par ces composants.
- `sprinter-i18n.js` : clés `jeux_*`. `index.css` : animations `jeux-pousse-*`.
- `tsc --noEmit` passe. Capture non faite : la fenêtre « TON NOM » couvrait
  l'accueil au premier lancement (Playwright, `npx vite --port 5181`, cliquer
  « J'AI DÉJÀ JOUÉ » puis « PASSER », puis fermer « TON NOM »).
- À faire : capture à 432 px de large, vérifier que le menu tient sans défiler
  (`useMenuSansDefiler`), ajuster si les tuiles prennent trop de hauteur.

## 2. À faire — Jumper n'a pas d'image de fond
Capture de l'auteur : accueil Jumper sur fond noir uni, aucun stade.
Piste : `changerDeJeu('jumper')` (`src/game/jeux.ts`) ne construit rien
(« son accueil regarde le stade tel que le passage l'a amené sur les
sautoirs »). Dans `GameCanvas.tsx`, `accueilSansScene` (≈ ligne 330) peint le
dégradé sombre quand `placerLaCameraDeLAccueil` (`scene-accueil.ts`) rend
false. Vérifier ce cas en Jumper, et si la caméra du passage est bien posée
sur les sautoirs à l'arrivée et au retour d'un concours. Non diagnostiqué.

## 3. À faire — pas de classement des duels pour Jumper
`TitleScreen.tsx` : `<PoulsDuels jeu={sauts ? 'sprinter' : jeu} …>` — en Jumper
le pouls des duels montre ceux de Sprinter. Voir `screens/arene/PoulsDuels` et
`DuelRanking.tsx` : prévoir un classement des duels propre aux sauts.
Non commencé.

Supprimer ce fichier quand tout est fait.
