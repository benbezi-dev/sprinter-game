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
