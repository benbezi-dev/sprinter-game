# Discussion « Mixamo » — mascottes Zuka et Kyro (9-10 décembre 2026)

Dépôt : benbezi-dev/sprinter-game · branche de travail : `ccr-fbc7b70c-ce2kkh` · PR #198 (fusionnée)

---

## Les demandes, dans l'ordre

1. « On va introduire les mascottes à travers l'événement, les quatre équipes de Noël. […] Après cet
   événement-là, les mascottes vont atterrir dans le jeu. Il faut qu'elles soient riggées complètement,
   animées avec des mouvements fluides via Mixamo d'Adobe, […] pas de mouvement parasite comme c'est
   déjà le cas. »
2. « Garde les noms […] ils sont dans les vidéos. Ce n'est pas Tic-Tac et Grelot. »
3. « C'est Zuka et Kiro. » → question : qui est qui ? → réponse : **Zuka = bandeau blanc** (le héros).
4. « Kyro avec un Y, pas avec un I », « pour que ça rappelle cryo, donc le froid ».
5. « Actuellement, dans l'événement, c'est écrit Tic-Tac et Grelot. Change-les. »
6. « Oui » (ouvrir la pull request). 7. « Fusion ». 8. « Déplace la discussion dans benbezi »,
   « sur le disque externe ». 9. « Exportations de cette discussion » (ce fichier).

---

## Ce qui est fait et en ligne

Vérifié le 9/12 au soir sur sprinter-game.com : `zuka.webp` et `kyro.webp` répondent (200),
`grelot.webp` n'existe plus (404) ; le code servi contient « Zuka », « Kyro », « L'Atterrissage »,
plus aucun « Tic-Tac ».

- **Les noms** : Grelot → **Zuka** (le héros, bandeau blanc, maillot or et marine) ; Tic-Tac → **Kyro**
  (le rival, lunettes bleues, tenue noire et turquoise ; le « y » pour « cryo », le froid). Mêmes noms en
  anglais. Changés dans `src/game/noel-clans.ts`, `NoelEquipes.tsx`, `docs/NOEL_CLANS.md`. Portraits
  renommés `public/noel/heros/zuka.webp` et `kyro.webp`. Le « grelot » du calendrier de l'Avent (la
  clochette du renne Givre) n'a pas été touché.
- **L'épilogue « L'Atterrissage »** (`ATTERRISSAGE`, `noel-clans.ts`), affiché quand l'Étoile est
  allumée (phase « fini ») :
  > La Trêve est finie. Le Père Noël a rangé ses pointes jusqu'à l'hiver prochain.
  > Mais Zuka et Kyro, eux, ne voulaient pas rentrer.
  > « Un an sans course ? Impossible », a dit Zuka. « Un an sans chrono ? Inacceptable », a dit Kyro.
  > Le Père Noël a ri si fort que le lac a tremblé. Il les a fait monter dans son traîneau, cap au sud.
  > Au petit matin, deux silhouettes ont atterri au bord de la piste. Un bandeau blanc. Des lunettes bleues.
  > Ils sont là, maintenant. Zuka fêtera tes records plus fort que toi. Kyro, lui, notera tout.

  Leurs dernières répliques de l'événement l'annoncent. Écran non vérifié à l'image (il n'apparaît qu'à
  la fin de l'événement).
- **PR #198** : contrôles « Types et build » et « Harnais des défis » réussis, conflit avec `main`
  résolu (ligne du Serment), fusionnée, déploiement GitHub Pages réussi.

---

## Mixamo : le diagnostic

Les mascottes actuelles (`src/game/mascotte-3d.ts`) jouent des clips Tripo sur un squelette UE5. Ces clips
sont imparfaits (bassin qui part de 1,8 m sur le côté, pieds sous le sol, mains dans le dossard) et le
code les rattrape à chaque image (`corrections.json`, 560 Ko). **Ces rattrapages sont les mouvements
parasites.** Avec Mixamo, le personnage est riggé une fois et toutes les animations sont faites pour ce
squelette : rien à corriger.

Autre problème trouvé : au repos, les mascottes ont les bras le long du corps (~22° de la verticale).
Pour Mixamo il faut un T-pose, sinon bras et torse se mélangent au skinning.

## Mixamo : ce qui est prêt (dans `main`)

| Outil | Rôle | État |
|---|---|---|
| `tools/mixamo/decompresser.mjs` | GLB du jeu → GLB lisible (meshopt et KTX2 décodés) | testé |
| `tools/mixamo/preparer.py` | maillage en T-pose, sans squelette, FBX pour Mixamo | testé, aperçus vérifiés |
| `tools/mixamo/a-envoyer/zuka-mixamo.fbx`, `kyro-mixamo.fbx` | les fichiers à importer sur mixamo.com | faits (Zuka 0,99 m, Kyro 0,97 m) |
| `tools/mixamo/assembler.py` | personnage + animations Mixamo → un GLB | testé sur un export Mixamo public |
| `src/game/mascotte-mixamo.ts` | lecteur du jeu, sans retouche des os, fondus 0,35 s | testé avec ce même export ; inactif (`MIXAMO_PRET = false`) |
| `tools/mixamo/essai.html?m=zuka` | page d'essai, un bouton par clip | faite |
| `docs/MASCOTTES_MIXAMO.md` | procédure complète et liste des animations | fait |

Outils : Blender en module Python (`pip install bpy`), lancer les scripts avec `python3 -I`.

## Ce qu'il reste à faire

1. **Toi, sur mixamo.com** (compte Adobe, je n'y ai pas accès) : importer chaque FBX, auto-rig avec le
   squelette standard 65 os (doigts compris), marqueur du menton bien sous la mâchoire ; télécharger le
   personnage (FBX Binary, With Skin, T-pose), puis chaque animation de la liste (FBX Binary, Without
   Skin, 30 fps, In Place quand la case existe).
   Animations : idle, salut, victoire, applaudit, rire, danse, provoc, moquerie, pointe, bras_croises,
   montre, etirements, echauffement, rageur, triste, defaite, surpris, course, marche.
2. **Moi, ensuite** : assembler, optimiser, vérifier sur la page d'essai, passer `MIXAMO_PRET` à true.
3. **À décider** : ouvrir les mascottes 3D au public après le 25/12 (aujourd'hui réservées au canal de
   test, `MASCOTTE_OUVERTE`).

## Limites connues

- Mixamo ne rigge qu'un corps par mascotte, au visage neutre : les gestes changent, pas le visage
  (hilare, furieux, en larmes…). Pour garder les visages, rigger aussi les 7 variantes Tripo.
- Déplacer la discussion sur le disque externe : impossible depuis cette session, aucun ordinateur n'y
  est relié (Remote Control : aucun dossier partagé). Tout est sur GitHub (`main`) : un `git pull` dans le
  dossier du jeu sur le disque externe récupère tout.
