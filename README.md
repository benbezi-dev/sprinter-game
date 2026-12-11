# Sprinter

Jeu d'athlétisme arcade bilingue (FR/EN) — 100 m, 200 m et 400 m, six étapes, de la rencontre scolaire à la finale intergalactique. Alternez deux touches (flèches gauche/droite) ou les deux zones tactiles pour sprinter.

Bilingual (FR/EN) arcade sprinting game — 100 m, 200 m and 400 m, six stages. Alternate two keys (left/right arrows) or the two touch zones to sprint.

## Lancer en local / Run locally

```bash
npm install
npm run dev
```

Puis ouvrez http://localhost:5173

## Build de production / Production build

```bash
npm run build      # génère le site statique dans dist/
npm run preview    # prévisualise le build
```

## Héberger sur GitHub Pages

1. Créez un dépôt GitHub et poussez ce code sur la branche `main`.
2. Dans le dépôt : **Settings → Pages → Source → GitHub Actions**.
3. Le workflow fourni (`.github/workflows/deploy.yml`) construit et publie automatiquement le jeu à chaque push sur `main`. Il définit `BASE_PATH` sur `/<nom-du-repo>/` automatiquement.

Le jeu sera disponible sur `https://<votre-utilisateur>.github.io/<nom-du-repo>/`.

## Contrôles / Controls

- **Flèches gauche/droite** (ou zones tactiles) : courir en alternant
- **L** : changer de langue FR/EN
- Bouton son : couper/activer la musique
- **Manette** (USB ou Bluetooth, PC et téléphone) :
  - en course : LB/LT/X/croix gauche = gauche, RB/RT/B/croix droite = droite ;
    A ou croix bas = casse ; Y ou croix haut = coup de coude ; clic d'un stick = couloir 2 ; Start = pause
  - dans les menus : croix ou stick gauche pour se déplacer, A pour valider, B pour fermer,
    stick droit pour faire défiler
  - sauts : LB/LT/X et RB/RT/B pour les jambes, la croix et A pour les boutons de l'écran
  - ville : stick gauche ou croix pour marcher, LT/RT tenu pour courir, LB/RB pour tourner la vue
  - poids : A (ou X, RT) pour la poussée
  - Select : l'aide des boutons, qui s'ouvre aussi toute seule à l'arrivée d'une manette

## Structure

- `src/game/` — moteur du jeu (physique, rendu low-poly, audio procédural, i18n)
- `src/game/rendu-premium.js` — la couche de finition : brume de distance,
  passes de tondeuse, grain du tartan, occlusion des bords, ombres douces,
  poussière des appuis, flashs dans les tribunes, vignettage. Elle se règle
  seule sur le framerate de l'appareil, et le jeu tourne sans elle.
- `src/components/` — interface React (écrans, HUD, contrôles tactiles)
- `public/` — icônes de l'application
