"""Les images de la maquette v3 : decors en jpg, planche d'icones decoupee (fond magenta). python3 tools/carriere-v3/images.py"""
from PIL import Image, ImageDraw
import os
ICI = os.path.dirname(os.path.abspath(__file__)); D = ICI + '/img/'; S = '/Volumes/MUSIQUE/BENBEZI/maquettes-carriere/v3/img/'
for n in ['stade-or', 'carte-semaine', 'stade-monde', 'duel', 'carte-fond']:
    Image.open(S + n + '.png').convert('RGB').save(D + n + '.jpg', quality=88)
im = Image.open(S + 'icones.png').convert('RGB'); W, H = im.size
# la bande blanche de la chaussure ressemblait au logo d'une vraie marque : repeinte en orange
bande = Image.new('L', (W, H), 0)
ImageDraw.Draw(bande).polygon([(178, 712), (182, 650), (205, 612), (262, 588), (297, 586), (297, 608), (262, 650), (228, 700), (200, 716)], fill=255)
sortie = []
for (r, g, b), z in zip(im.getdata(), bande.getdata()):
    m = min(r, b); k = max(0, min(1, (m - g - 60) / 110)); a = 1 - k
    if a < 1 and m > g: r -= (m - g) * k; b -= (m - g) * k
    if z and max(r, g, b) - min(r, g, b) < max(r, g, b) * .72:
        l = max(.35, min(1.03, (r + g + b) / 3 / 235)); r, g, b = 246 * l, 128 * l, 28 * l
    sortie.append((int(r), int(g), int(b), int(a * 255)))
out = Image.new('RGBA', (W, H)); out.putdata(sortie)
ys = [0, 415, 830, 1215, H]
for i, l in enumerate([['carte', 'semaine'], ['athlete', 'telephone'], ['argent', 'sante'], ['tenue', 'trophee']]):
    for j, n in enumerate(l):
        c = out.crop((j * W // 2, ys[i], (j + 1) * W // 2, ys[i + 1])); c = c.crop(c.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
        c.thumbnail((256, 256)); q = Image.new('RGBA', (256, 256)); q.paste(c, ((256 - c.width) // 2, (256 - c.height) // 2)); q.save(D + 'ic-' + n + '.png')
