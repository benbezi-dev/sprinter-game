# Perf mobile du canal test3d — audit et correctifs (14/12/2026)

Périmètre : le **mode test3d uniquement**, c'est-à-dire le build `VITE_CANAL=test` de la branche
`test-ferme/course-3d`, publié sur `/test3d/`. Travail fait sur `perf/mobile-ram-overhaul`, partie de
`test-ferme/course-3d`.

## Architecture détectée

React 19 + Vite 7 (TypeScript), jeu 2D en Canvas (`sprinter-app.js`), course 3D en **Three.js r180**
(`src/game/course-3d*`) : WebGL2, `EffectComposer` + `UnrealBloomPass` (halo), GLB meshopt et KTX2/Basis,
audio WebAudio. Enveloppe native Capacitor. Pas de PixiJS ni de Phaser.

Déjà en place avant ce travail, et laissé tel quel : paliers de qualité adaptatifs sur la cadence mesurée
(`paliers.ts`), libération GPU entre courses et stades (`memoire.ts`), chargement en deux temps
(essentiel / différé, suspendu pendant la course, respect de `saveData` : `chargement.ts`), AudioContext
suspendu quand l'onglet est caché (`engine.ts`), musiques ordinaires lues en flux, images en WebP, GLB en
meshopt et KTX2, versions mobiles des pièces de stade, vecteurs de travail au niveau module dans la boucle 3D.

## Mesure (scripts/mesure-test3d.mjs)

Chromium headless, Pixel 5 émulé (393×851, DPR 2,75), WebGL par SwiftShader, palier forcé à 2 (`?palier=2`,
celui où démarre un téléphone) pour comparer à configuration égale. La VRAM est **comptée à la source** :
chaque `texImage2D`, `texStorage2D`, `compressedTexImage2D`, `bufferData` et `renderbufferStorage*` est
additionné, chaque `delete*` soustrait. La toile (tampon par défaut) est estimée à part. Le PCM audio est
compté sur chaque `decodeAudioData`. Scénario : accueil, puis deux courses (premier lancement, 60 m en salle).

Limites : SwiftShader est un GPU logiciel, donc **la cadence mesurée ne vaut rien** pour un téléphone, et je
ne la compare pas. Un pilote mobile peut faire le MSAA sur la tuile (`multisampled_render_to_texture`) et ne
pas allouer certains tampons MSAA comptés ici. Les octets donnés sont ceux que le jeu **demande**. Le tas JS
(`performance.memory`) varie trop d'un passage à l'autre pour conclure, donc je ne m'en sers pas.
**Rien n'a été mesuré sur un vrai téléphone.**

Deuxième passe (même jour) : « sans perte de qualité ». Les trois réglages qui baissaient la qualité sur les
téléphones ≤ 2 Go (1,5 pixel par point, foule en demi-définition, lumière cuite en 1024 px) sont **retirés** :
tous les appareils ont la même image qu'avant. La mémoire est gagnée par la compression GPU (KTX2 UASTC, à
taille d'origine) et par le double tampon MSAA supprimé.

| VRAM au pic, course 2 (Mo) | textures + tampons + renderbuffers | toile | **total** |
|---|---|---|---|
| Avant (téléphone ordinaire) | 289,6 | 43,6 | **333,2** |
| Avant (`deviceMemory=2`) | 300,6 | 43,6 | **344,2** |
| Après, tous téléphones (4 passages) | 180,7 à 192,9 | 43,6 | **224 à 237** (−29 à −33 %) |

L'écart d'un passage à l'autre est de ±6 % (contenu de la course tiré au hasard). Un téléphone ≤ 2 Go a
désormais la même mémoire et la même image qu'un téléphone ordinaire.

Dans les 4 passages : 0 réponse ≥ 400, 0 erreur console, 0 exception JS. Build `vite build` et `tsc`
sans erreur.

Audio décodé, scénario mesuré : 1,9 Mo de PCM avant comme après (8 bruitages mono de moins de 2 s, la musique
est lue en flux). Championnat de France en direct, non mesuré parce qu'il faut le serveur, calculé à partir
des fichiers : chaque tour décode ~30 Mo de PCM (80 s, stéréo, 48 kHz). Avant, les tours déjà courus
restaient en mémoire (séries + demies + finale ≈ 90 Mo, le double si on passe du plein air à la salle).
Après, un seul tour est gardé (~30 Mo).

Réseau, scénario mesuré : 40,1 → 43,8 Mo (+3,7 Mo : un .ktx2 UASTC pèse 2 à 8 fois son .jpg ; c'est le prix
de la mémoire GPU divisée par 4 sans perte visible).

Poids disque : **pas réduit**. Le dépôt suivi pèse 879,1 Mo (plus 741 Mo d'historique `.git`), le build
test3d 588 Mo. J'ai ajouté 7 Mo (10 fichiers .ktx2, 3 scripts) ; `starter.glb` passe de 1,3 à 4,1 Mo.
Ce qui pèse le plus, ce sont des contenus servis (vidéos d'Halloween, modèles) et l'historique git : les
retirer ou réécrire l'historique sort du périmètre test3d et ne se décide pas sans l'auteur.

## Troisième passe (14/12, soir) : la 3D qui ne dessine plus rend sa mémoire

Demande de l'auteur : « sur les téléphones de moins de 2 Go de RAM le jeu lag et bug énormément » ; réduire la RAM et
la VRAM, qualité conservée, zéro perte.

Constat (code lu, puis mesuré). Le jeu crée jusqu'à 10 moteurs WebGL. La course 3D (`course-3d/scene.ts`) n'est
jamais libérée : hors course, sa toile est seulement cachée (`display:none`) et garde sa toile anticrénelée, la cible
du halo (couleur flottante ×4 échantillons) et la carte des ombres, pendant que l'écran de fin ouvre la mascotte
(un contexte de plus). La toile hors écran des vedettes (`vedette-3d.ts`, jusqu'à 2048 px de côté) et celle des
cinématiques (`voyage-3d-moteur.ts`, 1,5 à 2 fois l'écran) gardaient leur dernière taille pour toujours. La ville
de la Carrière rendait son moteur sans rendre son contexte.

Correctifs, sans rien changer à l'image :

1. **`src/game/toile-endormie.ts`** (nouveau) : une toile qui n'a pas dessiné depuis N ms appelle sa fonction de
   sommeil. Une minuterie par toile, réarmée au besoin ; rien n'est alloué par image.
2. **Course 3D endormie hors course** (`course-3d.ts`, `endormirLaCourse`, et `rendu-final.ts`,
   `libererLesTampons`) : cachée depuis 4 s, elle libère la cible du halo et sa chaîne, la carte des ombres, et
   ramène sa toile à 1×1. Le stade, la foule et les corps restent chargés, et les shaders restent compilés. Au
   retour, `afficher(true)` redonne la taille (`dimensionner`) ; three refait les cibles libérées à leur premier usage
   et les ombres sont recalculées à chaque image (pas d'`autoUpdate = false` dans la course). Le délai laisse un
   « rejouer » enchaîner sans réallocation.
3. **Vedettes** : 2 s sans athlète à dessiner, la toile passe à 1×1, et `dessiner()` la remet à la taille de l'image
   (`toile = 0`).
4. **Cinématiques de la Légende** : même chose après 2 s ; `poserLaScene()` remet la taille.
5. **Ville de la Carrière** : `forceContextLoss()` après `dispose()` (la toile est neuve à chaque `Ville`).
   LegendeGlobe n'est pas touché : il recrée son moteur sur la même toile, et lui faire perdre son contexte le
   casserait.

Mesures (`scripts/test-sommeil-veille.mjs`, Chrome sans fenêtre sur la carte Intel du Mac par Metal, Pixel 5 émulé,
palier 2, VRAM comptée à la source, toile comprise) :

| Moment | Avant | Après |
|---|---|---|
| En course | 223,9 Mo | 223,9 Mo |
| Menu, 1,5 s après la course | 230,7 Mo | 230,7 Mo |
| **Menu, 6,5 s après la course** | **233,6 Mo** | **104,6 Mo (−129 Mo, −55 %)** |
| Course suivante | 233,5 Mo | 240,2 Mo (mêmes tailles de toile et de tampons ; l'écart vient des coureurs tirés au hasard) |

0 erreur JS dans les deux versions. Image : `scripts/test-sommeil-pixels.mjs` rend la chaîne du jeu (halo, ombres
PCFSoft, ACES, ×2 pixels), puis l'endort et la réveille avec les mêmes appels : **0 octet différent sur 4 571 376**,
sur la carte Intel comme sous SwiftShader. Une course réveillée a aussi été regardée à l'écran : salle, foule, ombres.

RAM côté JavaScript, instantané du tas après deux courses (`TAS=` dans le même test) : 114 Mo de tampons binaires,
dont 45 Mo de copies des textures KTX2 déjà envoyées à la carte, 17 Mo de géométrie, 26 Mo de sources d'images
(dont les textures peintes « figées » du 12/12) et 7 Mo d'animations. **Je n'y ai pas touché.** Ces copies servent
à refaire l'image quand le téléphone perd son contexte graphique : les libérer donnerait des textures noires après
une perte, ce qui est une perte de qualité. Pour les libérer sans ce risque, il faudrait recharger les modèles au
retour du contexte, ce qui demande un chantier à part.

Pas fait, pas mesuré : un vrai téléphone. Le gain réel dépend du pilote : un GPU mobile peut faire l'anticrénelage
de la toile dans sa mémoire de tuile sans allouer ce que le compteur compte.

## Correctifs (fichiers, lignes)

1. **Double tampon MSAA du halo**, `src/game/course-3d/rendu-final.ts:59`. `OutputPass` gardait
   `needsSwap = true` : le composeur échangeait ses deux render targets à chaque image, donc les deux étaient
   alloués (couleur RGBA16F ×4 échantillons, profondeur ×4, résolution). Avec `needsSwap = false`, une seule
   cible est utilisée et l'image est identique. Gain : 56,6 Mo au Pixel 5, palier 2. Concerne tous les
   appareils qui ont le halo (paliers 2 et 3).
2. **Salle en KTX2 UASTC, à taille d'origine, sur tous les appareils**, `src/game/texture-stable.ts` (liste
   `KTX2`, `brancher`, `textureStable`) et `src/game/chargeur-gltf.ts` (`chargerKTX2`). Six textures de la salle
   (tartan, rugosité, chêne et son relief, bardage et son relief) et les quatre lumières cuites (2048 px) :
   4 octets par pixel → 1 sur la carte graphique (ASTC, BC7 ou ETC2 selon le GPU). Jour ou nuit : ~50 Mo de
   VRAM en moins. Contrôle de rendu dans Chromium (ASTC), texture KTX2 contre JPG, même quad : PSNR 46 à 67 dB
   au niveau 0, 46 à 64 dB avec mipmaps ; orientation et espace de couleur identiques. `tartan-relief` reste en
   JPG (32,7 dB en UASTC : son bruit de granules s'y perd). Repli sur le .jpg si le KTX2 échoue (vérifié : sans
   moteur au bout de 8 s, le .jpg s'affiche). L'attente n'est plus une toile 2D aux dimensions du fichier
   (16 Mo de RAM pour une lumière de 2048 px) mais un pixel de la teinte moyenne.
3. **`starter.glb` en UASTC**, `src/assets/starter/starter.glb` (outil de l'auteur,
   `tools/assets/textures-ktx2.mjs --uastc`, désormais normales comprises en qualité 3 sans RDO et mipmaps en
   filtre box comme le navigateur). VRAM ~28 → ~7 Mo, PSNR 46 à 50 dB. Il n'est pas chargé dans la course
   mesurée (60 m en salle) : ce gain n'apparaît pas dans le tableau.
4. Généré par `scripts/optimize-assets.mjs` (refuse un .ktx2 sous 44 dB).
5. **Musique du championnat, un seul tour en mémoire**, `src/game/musique-championnat.ts:397`. L'`AudioBuffer`
   reste nécessaire : les blocs se calent à l'échantillon sur l'horloge de la salle, ce qu'un `<audio>` en
   flux ne sait pas faire.
6. **Allocations dans la boucle à 60 Hz** :
   - `src/game/course-3d.ts:162` (concat du fantôme),
   - `:169` (tableau des corps partis),
   - `:256` (un tableau `[e0, e1]` par tronc),
   - `:293` (closure `forEach`) ;
   - `src/game/course-3d/haies.ts:51,57` (un tableau et une closure par haie, soit ~80 par image) ;
   - `src/game/course-3d/corps.ts:1114` (un tableau par coureur pour les gestes).
7. **`.gitignore` verrouillé** : `*.bak`, `*.orig`, `*.blend1`, `Thumbs.db`, `playwright-report/`, `test-results/`.

## Demandes non appliquées, et pourquoi

- **DPR à 1,0 quand l'image dépasse 22 ms** : l'auteur l'a essayé puis retiré le 10/11 (« on perd énormément
  en qualité », `paliers.ts`, clé `sprinter_palier3d-v4`), et il refuse de descendre sous 1,5 sur téléphone
  (crénelage des lignes de couloir, 24/10). C'est incompatible avec « aucune régression visuelle
  perceptible ». Le réglage adaptatif existant reste en place (seuil relatif à la cadence de l'écran, paliers
  de 0 à 3).
- **`antialias: false` / `alpha: false` / `stencil: false` sur la toile WebGL** : l'anticrénelage a été
  demandé par l'auteur, et le rendu direct sans halo (paliers 0 et 1, monde Jumper) en a besoin. Je n'y ai pas
  touché.
- **Musiques en `<audio>` au lieu de `decodeAudioData`** : les musiques ordinaires le sont déjà. Le
  championnat et le spectacle d'ouverture ont besoin d'un calage à l'échantillon (voir le point 5).
- **Conversion de masse des images et vidéos** : 2176 WebP, 45 JPG, 15 PNG, 219 GLB (meshopt et KTX2), déjà
  optimisés. Je n'ai réencodé aucun original : cela aurait changé l'image sur tous les appareils, sans mesure
  qui montre un gain dans test3d. La vidéo `public/videos/sprinter.mp4` (High, 24 i/s) ne se lance qu'à la
  demande.
- **Fichiers `.blend` suivis** (4 fichiers, 5,9 Mo, dont `unity/AurelManga/Aurel_Manga.blend1`, une sauvegarde
  automatique de Blender) : hors du périmètre test3d, non retirés. Retirer le `.blend1` de l'index ne libère
  rien dans l'historique.
- **Pool d'objets générique** : la boucle 3D réutilise déjà ses objets (InstancedMesh, vecteurs de travail),
  donc je n'ai pas trouvé d'entité allouée par image qui le justifie.
- `tools/performance-test.mjs` échouait avant ce travail (il lisait dans `course-3d.ts` un code déplacé dans `paliers.ts` le 11/11) : corrigé, il lit `paliers.ts`.

## Outils ajoutés

- `scripts/profil-assets.mjs` : profil statique (taille, dimensions, VRAM, durée/débit/PCM, triangles et
  textures des GLB).
- `scripts/optimize-assets.mjs` : génère les .ktx2 de la salle avec contrôle PSNR (idempotent, `--forcer`, `--rapport`),
  analyse l'usage des images dans `src/` (aucune planche découpée par coordonnées n'est redimensionnée) et
  fait l'inventaire audio.
- `scripts/mesure-test3d.mjs` : le banc ci-dessus. Il a besoin de Playwright (`npm i -D playwright` ou celui
  du système). Exemple :
  `node scripts/mesure-test3d.mjs 'http://localhost:4173/sprinter/test3d/?palier=2' --memoire 2 --detail`.

## Annexe : top 30 (public/ et src/assets/, avant)

```
# Top 30 fichiers (public, src/assets)
    9.54 Mo  public/modeles/amsalem/tribune-ultra.glb  399999 tris, 3 tex (4096x4096 ktx2 4096x4096 ktx2 4096x4096 ktx2), VRAM tex 48.00 Mo [EXT_meshopt_compression,KHR_texture_basisu]
    8.05 Mo  public/videos/sprinter.mp4  50.0 s, 1349 kb/s, 720x1280 h264/High 24000/1001, 48000 Hz 2 can., PCM 18.33 Mo
    7.86 Mo  public/halloween/intro-fr.mp4  45.0 s, 1465 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 16.48 Mo
    7.84 Mo  public/halloween/intro-en.mp4  45.0 s, 1461 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 16.48 Mo
    6.56 Mo  public/halloween/piece-02-en.mp4  65.6 s, 838 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 24.02 Mo
    6.55 Mo  public/halloween/piece-07-en.mp4  64.7 s, 849 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 23.69 Mo
    6.40 Mo  public/modeles/stades-ultra/halloween/maison.glb  232148 tris, 0 tex (), VRAM tex 0.00 Mo [EXT_meshopt_compression,KHR_mesh_quantization]
    6.27 Mo  public/modeles/stades-ultra/halloween/poubelles.glb  229185 tris, 0 tex (), VRAM tex 0.00 Mo [EXT_meshopt_compression,KHR_mesh_quantization]
    6.22 Mo  public/modeles/stades-ultra/halloween/porte.glb  221905 tris, 0 tex (), VRAM tex 0.00 Mo [EXT_meshopt_compression,KHR_mesh_quantization]
    5.98 Mo  public/modeles/stades-ultra/halloween/reverbere.glb  229458 tris, 0 tex (), VRAM tex 0.00 Mo [EXT_meshopt_compression,KHR_mesh_quantization]
    5.96 Mo  public/halloween/piece-01-en.mp4  66.4 s, 753 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 24.30 Mo
    5.79 Mo  public/modeles/stades-ultra/montreuil/cabine.glb  225459 tris, 0 tex (), VRAM tex 0.00 Mo [EXT_meshopt_compression,KHR_mesh_quantization]
    5.77 Mo  public/halloween/piece-03-fr.mp4  64.8 s, 746 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 23.75 Mo
    5.76 Mo  public/halloween/piece-12-en.mp4  64.2 s, 753 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 23.50 Mo
    5.75 Mo  public/modeles/stades-ultra/montreuil/mat.glb  214966 tris, 0 tex (), VRAM tex 0.00 Mo [EXT_meshopt_compression,KHR_mesh_quantization]
    5.74 Mo  public/halloween/piece-03-en.mp4  65.6 s, 735 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 24.01 Mo
    5.73 Mo  public/halloween/piece-02-fr.mp4  58.3 s, 825 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 21.34 Mo
    5.72 Mo  public/halloween/piece-07-fr.mp4  54.9 s, 874 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 20.10 Mo
    5.61 Mo  public/halloween/piece-01-fr.mp4  60.9 s, 772 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 22.29 Mo
    5.45 Mo  public/halloween/piece-09-en.mp4  63.7 s, 718 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 23.32 Mo
    5.24 Mo  public/vedettes/meba-plein.glb  62088 tris, 1 tex (2048x2048 ktx2), VRAM tex 4.00 Mo [KHR_materials_specular,KHR_texture_basisu]
    5.16 Mo  public/halloween/piece-12-fr.mp4  57.4 s, 754 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 21.01 Mo
    5.14 Mo  public/halloween/piece-09-fr.mp4  55.6 s, 775 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 20.37 Mo
    4.91 Mo  public/halloween/piece-10-en.mp4  61.2 s, 673 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 22.41 Mo
    4.82 Mo  public/halloween/piece-04-en.mp4  65.6 s, 617 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 24.02 Mo
    4.80 Mo  public/halloween/piece-04-fr.mp4  62.9 s, 641 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 23.03 Mo
    4.72 Mo  public/halloween/piece-05-en.mp4  61.5 s, 644 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 22.51 Mo
    4.72 Mo  public/halloween/piece-08-en.mp4  56.1 s, 705 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 20.55 Mo
    4.70 Mo  public/modeles/danses/meshy-danses.glb  0 tris, 0 tex (), VRAM tex 0.00 Mo []
    4.67 Mo  public/halloween/piece-13-en.mp4  54.8 s, 715 kb/s, 720x1280 h264/High 30/1, 48000 Hz 2 can., PCM 20.08 Mo

# Top 30 dossiers
   65.36 Mo  public/modeles/mascotte
   47.44 Mo  src/assets/legende
   37.27 Mo  public/modeles/stades-ultra
   36.52 Mo  public/modeles/boss-plein
   27.89 Mo  public/modeles/premium
   15.73 Mo  public/modeles/amsalem
   11.02 Mo  src/assets/championnat
   11.01 Mo  public/modeles/stades
    8.05 Mo  public/videos/sprinter.mp4
    7.86 Mo  public/halloween/intro-fr.mp4
    7.84 Mo  public/halloween/intro-en.mp4
    7.82 Mo  public/modeles/stades-mobile
    7.21 Mo  public/decors-ultra/halloween-a22
    7.12 Mo  public/decors-ultra/halloween-a20
    7.06 Mo  public/decors-ultra/halloween-a18
    6.89 Mo  public/decors-ultra/halloween-a14
    6.82 Mo  public/decors-ultra/halloween-a13
    6.68 Mo  public/decors-ultra/halloween-a11
    6.65 Mo  public/decors-ultra/arcenciel
    6.56 Mo  public/halloween/piece-02-en.mp4
    6.55 Mo  public/halloween/piece-07-en.mp4
    6.49 Mo  public/decors-ultra/halloween-a8
    6.41 Mo  public/decors-ultra/halloween-a7
    6.33 Mo  public/decors-ultra/halloween-a6
    6.24 Mo  public/decors-ultra/halloween-a5
    5.96 Mo  public/halloween/piece-01-en.mp4
    5.77 Mo  public/halloween/piece-03-fr.mp4
    5.76 Mo  public/halloween/piece-12-en.mp4
    5.74 Mo  public/halloween/piece-03-en.mp4
    5.73 Mo  public/halloween/piece-02-fr.mp4

Total : 2573 fichiers, 577.02 Mo
```

Remesuré le 22/12/2026 après fusion de la version de test (Mac, Pixel 5 émulé, palier 2) : 239,1 Mo en course, 120,6 Mo au menu, 248,5 Mo au réveil ; 0 erreur, 0 octet d'image différent.
