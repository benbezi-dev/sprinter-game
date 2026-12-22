# SprinterGame · Grand motif de dos pour les finalistes

Sélection de huit joueurs confirmée par l’auteur, avec Andiii. Le PNG transparent est le fichier couleur de production. Voir Lire-avant-impression.txt pour les précautions et paramètres restant à valider.

Pour régénérer les exports sur macOS avec sharp 0.35.5, Python avec fonttools et Pillow, exécuter depuis ce dossier les commandes suivantes.

```sh
mkdir -p Personnalises Impression Technique
cd Creation
node trame.cjs
node optimise.cjs
python3 finale.py
node export.cjs
cd ..
python3 Creation/verifier.py
```

La version actuelle utilise une trame fine. Comparaison.png montre l’ancienne version à gauche et la nouvelle à droite. Simulation.png illustre le placement de la version précédente. Consulter Collection.jpg pour les motifs actualisés.
