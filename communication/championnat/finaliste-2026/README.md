# SprinterGame · Finaliste 2026

Proposition de dos pour les finalistes de Val-de-Reuil. Le geste de Zuka et Kyro reprend l’affiche des qualifications. Benbezi est prévu devant, séparément.

Le fichier DTF à transmettre est le PNG transparent, 3 543 × 3 885 pixels à 300 ppp, soit 30 × 32,9 cm. Le SVG autonome permet de changer de taille. Le fond sombre est réservé à Apercu.png. Les effets dorés sont des dégradés imprimés. Le rendu sur tissu reste à tester.

## Reproduire les exports

Dans DTF, lancer dans cet ordre avec Node et sharp disponibles, puis Python avec vtracer 1.0.0 et fonttools 4.60.2. Les deux premières commandes recréent la mascotte vectorisée puis les deux dernières assemblent et contrôlent les fichiers. Le script de traçage utilise /private/tmp sur macOS.

```sh
node ../Création/trace.cjs
python3 ../Création/tracer.py
python3 ../Création/insigne.py
node ../Création/export.cjs
```

Les 8 déclinaisons reprennent les pseudos en capitales des huit destinataires choisis pour le 60 m, dont Andiii, médaillé de bronze en petite finale. Pour régénérer les SVG et les PNG nominatifs à partir des sources, depuis DTF, après les commandes ci-dessus, utiliser les commandes suivantes.

```sh
mkdir -p ../Personnalises
python3 ../Création/pseudos.py
node ../Création/serie.cjs
```
