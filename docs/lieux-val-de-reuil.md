# Carrière de légende à Val-de-Reuil

La carte de la semaine et le téléphone partagent le même sélecteur. Les lieux de la vie quotidienne, du sport et de la culture donnent accès aux actions de la carrière. Les balades sont des circuits pédestres. La distance indiquée sur la carte inclut la marche jusqu’au départ. Le tracé turquoise suit le parcours et le joystick permet de reprendre la main. En vue légère, le coût en temps est simulé sur le même trajet.

## Les balades

| Circuit | Départ et passage | Longueur en jeu hors approche |
| --- | --- | ---: |
| Les deux rives de l’Eure | Parvis de la gare, passerelle, pont de l’avenue des Falaises | 706 m |
| Voie verte et étang | Voie Marmaille, bord de l’Eure et retenue | 641 m |
| Le plan d’eau de la gare | Au nord des voies, vers la gravière | 468 m |

Les parcours sont conçus pour le jeu. Les passages et distances peuvent différer du terrain. Les deux rives de l’Eure sont dans la zone jouable. La Seine est en dehors de cette zone. La rame de la gare est fixe. Le parcours de côte des Damps est une scène distincte à laquelle le joueur accède depuis la lisière. L’inclinaison est un réglage de jeu.

## Modèles et repères

Le fichier `src/game/athlete/sorties.ts` regroupe les équipements par site. Les dates, les activités, les durées et les effets sur les jauges sont des choix de jeu. Les équipements scolaires signalés sont vus de l’extérieur. Les installations internes du centre de détention ne sont pas proposées. Plusieurs lieux éloignés ont un départ dans la zone jouable. Un point de destination ne garantit ni un intérieur dédié, ni une reproduction exacte du bâtiment.

La géométrie des terrains du Jardin sportif partage son repère avec les collisions dans `jardin.ts`. Le terrain transversal associe le basket et les cages de football. Les panneaux, les tracés, les structures et les couleurs ont été recréés dans le moteur. Le site Victor-Hugo a son propre repère.

## Parc des sports

La vue d’ensemble est accessible en 3D depuis le stade et les équipements voisins. Son point de départ se trouve côté ville. La caméra tourne autour du complexe avec les deux flèches. Le terrain d’honneur et les emprises des bâtiments servent de repères. Les dimensions des accès, des équipements de piste et des places de stationnement sont approximatives. Le stade, les deux gymnases, le complexe Bernard Lacoste, la tribune, la halle Jesse Owens et les terrains annexes restent des représentations stylisées.

La [vue aérienne IGN](https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ORTHOIMAGERY.ORTHOPHOTOS&STYLES=&CRS=EPSG:4326&BBOX=49.2683,1.1939,49.2733,1.2009&WIDTH=1080&HEIGHT=1176&FORMAT=image/jpeg) sert de référence pour l’implantation. La piste et la halle reprennent les modèles du jeu.

## Sources des repères

- [Data ES du ministère des Sports](https://equipements.sports.gouv.fr/explore/dataset/data-es/) et [Basilic du ministère de la Culture](https://www.data.gouv.fr/datasets/base-des-lieux-et-equipements-culturels-basilic), commune 27701.
- [Guide des sports de Val-de-Reuil](https://www.valdereuil.fr/wp-content/uploads/2024/04/SPORTS_AVRIL_2025.pdf#page=7) et [photographie municipale des agrès](https://www.valdereuil.fr/wp-content/uploads/2026/07/07-1-FIN-SC-Convention-mecenat-aire-de-musculation-jardin-sportif.pdf#page=5).
- [Guide culturel](https://www.valdereuil.fr/wp-content/uploads/2023/05/LaCulture_09_2024.pdf), [Maison de la jeunesse et des associations](https://www.valdereuil.fr/services-municipaux/culture/la-maison-de-la-jeunesse-et-des-associations) et [Atelier 110](https://www.valdereuil.fr/wp-content/uploads/2025/03/Valdereuil_infos-35-MARS-AVRIL-MAI-2025.pdf#page=11).
- [Voie verte](https://www.valdereuil.fr/wp-content/uploads/2018/01/VOIE-VERTE-2018.pdf) et [sentiers de Val-de-Reuil](https://www.valdereuil.fr/wp-content/uploads/2018/01/Randonnee-Vallee-EURE.pdf).
- [IGN](https://geoservices.ign.fr/bdtopo), BD TOPO, surfaces hydrographiques, licence ouverte. Orthophotographie consultée pour la disposition du Jardin sportif. Voirie et emprises du plan du jeu © [contributeurs OpenStreetMap](https://www.openstreetmap.org/copyright).

## Contrôles locaux

Lancer `npm run dev -- --host 127.0.0.1 --port 5187 --strictPort --mode test`. La [ville de démonstration](http://127.0.0.1:5187/tools/ville/apercu.html) utilise la sauvegarde du navigateur sur cette origine locale. Les [essais des séances](http://127.0.0.1:5187/tools/apercu-seances.html) démarrent avec un athlète de démonstration.

Les commandes `node tools/ville/navigation-test.mjs` et `node tools/seances-test.mjs` vérifient les trajets, les passages, les appuis et les transitions de pose.
