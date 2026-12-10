# Zuka et Kyro riggés par Mixamo

Demande de l'auteur (09/12/2026) : les mascottes arrivent dans le jeu **après**
l'événement de Noël (l'épilogue « L'Atterrissage », `ATTERRISSAGE` dans
`src/game/noel-clans.ts`), riggées entièrement et animées avec Mixamo, sans
mouvement parasite.

## Pourquoi les mouvements parasites

Les mascottes actuelles (`src/game/mascotte-3d.ts`) jouent les clips de Tripo
sur un squelette UE5. Ces clips sont imparfaits (bassin qui part de 1,8 m sur le
côté, pieds sous le sol, mains dans le dossard) et le code les rattrape à chaque
image : bassin ramené, bras repliés, `corrections.json` (560 Ko). Ce sont ces
rattrapages qu'on voit.

Avec Mixamo, le personnage est riggé une fois et toutes les animations sont
faites pour **ce** squelette. Le nouveau lecteur (`src/game/mascotte-mixamo.ts`)
les joue telles quelles, avec des fondus de 0,35 s. Aucune retouche des os.

## Ce qui est prêt

| Étape | Outil | État |
|---|---|---|
| GLB du jeu → GLB en clair (meshopt et KTX2 décodés) | `tools/mixamo/decompresser.mjs` | fait, testé |
| Maillage en T-pose, sans squelette, FBX pour Mixamo | `tools/mixamo/preparer.py` | fait : `tools/mixamo/a-envoyer/zuka-mixamo.fbx`, `kyro-mixamo.fbx` (+ aperçus PNG) |
| FBX Mixamo (personnage + animations) → un GLB | `tools/mixamo/assembler.py` | fait, testé sur un export Mixamo public |
| Lecteur du jeu, même interface que l'ancien | `src/game/mascotte-mixamo.ts` | fait, testé avec ce même export |
| Page d'essai (un bouton par clip) | `tools/mixamo/essai.html?m=zuka` | faite |
| **Rigging et animations sur mixamo.com** | compte Adobe de l'auteur | **à faire** |

Blender n'est pas nécessaire en application : `pip install bpy` (Blender 5.3 en
module Python) suffit. Lancer les scripts avec `python3 -I`.

## 1. Préparer les FBX (déjà fait une fois, à refaire si le modèle change)

```
node tools/mixamo/decompresser.mjs public/modeles/mascotte/anime/heros.glb /tmp/zuka-clair.glb
python3 -I tools/mixamo/preparer.py -- /tmp/zuka-clair.glb zuka-mixamo.fbx zuka-tpose.png
node tools/mixamo/decompresser.mjs public/modeles/mascotte/anime/rival.glb /tmp/kyro-clair.glb
python3 -I tools/mixamo/preparer.py -- /tmp/kyro-clair.glb kyro-mixamo.fbx kyro-tpose.png
```

Zuka : 0,99 m, envergure 0,84 m. Kyro : 0,97 m, envergure 0,92 m.

## 2. Sur mixamo.com (pour chacun des deux)

1. **Upload Character** → le FBX. Mixamo affiche le personnage texturé.
2. **Auto-Rigger** : placer les marqueurs (menton, poignets, coudes, genoux,
   aine). Choisir **Skeleton LOD : Standard Skeleton (65)** — avec les doigts.
   Les mascottes ont une grosse tête : poser le marqueur du menton bien sous la
   mâchoire, sinon la tête se déforme quand le cou tourne.
3. Vérifier sur l'aperçu qui bouge : rien ne doit traîner (bras collés au
   torse, cheveux qui suivent l'épaule). Sinon, refaire l'étape 2.
4. **Download** le personnage seul (sans animation sélectionnée, en T-pose) :
   *FBX Binary*, *With Skin* → `zuka.fbx`.
5. Pour chaque animation de la liste ci-dessous : la chercher, régler
   (cocher **In Place** quand la case existe), **Download** : *FBX Binary*,
   *Without Skin*, *30 fps* → `<nom-court>.fbx`.

### Les animations (noms courts → recherche sur Mixamo)

Le nom court est celui que le jeu demande (`EQUIVALENTS` dans
`mascotte-mixamo.ts` y ramène tous les anciens gestes). Les termes de recherche
sont indicatifs : choisir l'animation qui va le mieux au caractère.

| Nom court | Chercher | Zuka | Kyro |
|---|---|---|---|
| `idle` | Breathing Idle / Happy Idle (Zuka), Idle bras croisés (Kyro) | ✔ | ✔ |
| `salut` | Waving | ✔ | ✔ |
| `victoire` | Victory / Cheering | ✔ | ✔ |
| `applaudit` | Clapping | ✔ | ✔ |
| `rire` | Laughing | ✔ | ✔ |
| `danse` | Dancing (boucle) | ✔ | |
| `provoc` | Taunt | ✔ | ✔ |
| `moquerie` | Taunt / Laughing pointé | | ✔ |
| `pointe` | Pointing | | ✔ |
| `bras_croises` | Crossed Arms / Standing Arms Crossed | | ✔ |
| `montre` | Looking at watch (ou Checking) | | ✔ |
| `etirements` | Stretching / Warming Up | ✔ | ✔ |
| `echauffement` | Jumping Jacks / Warming Up | ✔ | ✔ |
| `rageur` | Angry / Stomping | ✔ | ✔ |
| `triste` | Sad Idle / Crying | ✔ | ✔ |
| `defaite` | Defeated / Kneeling | ✔ | ✔ |
| `surpris` | Surprised / Shocked | ✔ | ✔ |
| `course` | Running / Sprint (In Place) | ✔ | ✔ |
| `marche` | Walking (In Place) | ✔ | ✔ |

## 3. Assembler et publier

```
python3 -I tools/mixamo/assembler.py -- zuka.fbx public/modeles/mascotte/mixamo/zuka.glb \
  idle=idle.fbx salut=salut.fbx victoire=victoire.fbx ...
node tools/assets/optimiser-glb.mjs ...   # puis textures-ktx2.mjs, comme les autres modeles
```

Même chose pour `kyro.glb`. Vérifier sur `npm run dev` →
`/tools/mixamo/essai.html?m=zuka` et `?m=kyro`. Puis passer `MIXAMO_PRET` à
`true` dans `src/game/mascotte-mixamo.ts` **dans le même commit** que les deux
fichiers : tous les écrans prennent alors les mascottes Mixamo.

## Limites connues

- **Les visages** : les expressions de Tripo (hilare, furieux, larmes, choqué,
  sourire, fureur, stupeur) sont des modèles séparés. Le lecteur Mixamo n'a
  qu'un corps par mascotte, au visage neutre : le geste change, pas le visage.
  Pour les garder, préparer et rigger aussi chaque visage (même procédure, mêmes
  animations) ; le lecteur devra alors charger le visage demandé.
- **Ouverture au public** : les mascottes 3D restent derrière
  `MASCOTTE_OUVERTE` (`src/components/MascotteFin.tsx`, canal de test). Les
  ouvrir à tous après le 25/12 est une décision à prendre une fois les fichiers
  Mixamo vérifiés.
