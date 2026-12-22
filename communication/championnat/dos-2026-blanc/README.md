# SprinterGame · Dos des finalistes pour t-shirt blanc

Trame fine de 35 lpi sur tissu blanc, texte du pseudo en réserve, mentions en bleu marine. La variante noire est conservée dans le dossier voisin dos-2026. Pour les contrôles du RIP, voir Lire-avant-impression.txt.

Reproduction des 9 PNG, du SVG de composition, des masques, du test, des aperçus et du ZIP avec Node, sharp 0.35.5, Python, fonttools et Pillow.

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

Les deux planches sont des alternatives. Après avoir généré les PNG nominatifs, lancer les commandes suivantes depuis ce dossier.

```sh
python3 Creation/planches.py 240
python3 Creation/planches.py 180
python3 Creation/verifier_planches.py
```

Le contrôle relit les PNG, les masques et les métadonnées et compare chaque rangée aux pixels des huit images sources.

Pour la planche haute définition de 58 × 240 cm sur t-shirt blanc, partir des exports ci-dessus. NumPy est également nécessaire. Les fichiers de travail sont produits dans /private/tmp/sg-dtf-600 sur le Mac. Les 600 ppp concernent le lettrage et la trame. Le dessin du stade garde la définition de sa source matricielle.

```sh
mkdir -p 'Haute definition'
cd Creation
node haute-definition.cjs
cd ..
python3 Creation/planche_hd.py
python3 Creation/controle_hd.py
python3 Creation/apercu_hd.py
```
