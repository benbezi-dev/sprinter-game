# Travail en cours à reprendre (12/12/2026)

Branche : `claude/sweet-johnson-qelwdw`. Rien n'est fusionné dans `main`.

## 1. FAIT ET VÉRIFIÉ (13/12) — le sélecteur des autres jeux
`SelecteurJeux.tsx` + `TitleScreen.tsx` + clés `jeux_*` + animations `jeux-pousse-*`.
Capture Playwright à 432×1000 : tuiles visibles, menu sans défilement, sur
Sprinter comme sur Jumper (pastille SPRINTER). Rien à faire.

## 2. À faire — Jumper n'a pas d'image de fond (NON REPRODUIT de façon fiable)
Capture de l'auteur : accueil Jumper sur fond bleu-noir uni, ni stade ni coureurs.
Établi le 13/12 (Playwright, 432×1000, `npx vite --port 5181`) :
- Entrer dans Jumper par la tuile JUMPER : le stade s'affiche (capture).
- Redimensionner ensuite (1000 → 940 px) : UNE fois noir à 1,5 s, puis stade
  revenu ; les essais suivants, stade toujours visible. Non concluant.
- Le bleu-noir de la capture correspond au dégradé de `accueilSansScene`
  (GameCanvas.tsx ≈ l. 330 : #0a0f1c → #05070d), ou au voile du passage
  (passage.ts, `voile` 0,92 à la fin de l'aller vers Jumper, tant que
  `courant` n'est pas remis à null).
- En Jumper, TitleScreen retire `data-accueil-scene` (l. 464, `sauts ? {} : …`,
  commit 8a89cce, sans raison écrite) : sans scène, si la clé
  `VW x VH : raceKey` change, `placerLaCameraDeLAccueil` rend false → dégradé.
  Remettre la scène en Jumper n'a rien changé dans mes essais : correctif ANNULÉ.
- À demander à l'auteur : comment il arrive sur cet écran (après un concours ?
  après rotation ? appli Android ou site ?).

## 2 bis. Bogue trouvé en chemin — quitter un concours ramène à Sprinter
Vu deux fois (fin simulée `rangerConcoursSaut()` + `finirSaut()`, et touche
retour) : on revient sur l'accueil SPRINTER, `G.jeu = 'sprinter'`.
Cause lue dans le code : `goHome` → `buildLevel(0)` sur `raceKey` '60' →
`G.apresConstruction` (jeux.ts l. 157) → `changerDeJeu('sprinter')` +
`allerAu('sprinter')`. Non corrigé.

## 3. À faire — pas de classement des duels pour Jumper
`TitleScreen.tsx` : `<PoulsDuels jeu={sauts ? 'sprinter' : jeu} …>` — en Jumper
le pouls des duels montre ceux de Sprinter. Voir `screens/arene/PoulsDuels` et
`DuelRanking.tsx` : prévoir un classement des duels propre aux sauts.
Non commencé.

Supprimer ce fichier quand tout est fait.
