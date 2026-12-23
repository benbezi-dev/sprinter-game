#!/usr/bin/env python3
"""MON VISAGE : du releve de tools/calibrer-visages.ts (JSON) aux fichiers du jeu.
  calibrer.py <releve.json> [planche.png]
Ecrit src/assets/visage/corps.bin (cadre + 468 reperes par corps) et src/assets/visage/corps/<corps>.webp : la couleur nue
du visage vu de face, et dans l'alpha la part ou la photo a le droit d'aller (la peau, ni meche, ni bandeau, ni cheveux)."""
import json, os, struct, sys
import cv2, numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(ICI, '../../src/assets/visage'); os.makedirs(OUT + '/corps', exist_ok=True)
D = json.load(open(sys.argv[1])); N = 256
src = open(os.path.join(ICI, '../../src/game/visage/maillage.ts')).read()
OVALE = [int(x) for x in src.split('OVALE = [')[1].split(']')[0].split(',')]
# le coeur du visage (sourcils, yeux, nez, bouche) : toujours permis, rien ne passe devant
COEUR = [70, 63, 105, 66, 107, 336, 296, 334, 293, 300, 383, 340, 425, 432, 422, 424, 418, 421, 200, 201, 194, 204, 202, 212, 205, 111, 156]
# (chez eux, une meche tombe jusqu'au bout des sourcils)
MECHES = {'pro-lucas', 'pro-marcus', 'pro-nia'}
COEUR_ETROIT = [105, 66, 107, 336, 296, 334, 359, 340, 425, 432, 422, 424, 418, 421, 200, 201, 194, 204, 202, 212, 205, 111, 130]
# (le front de Kofi est aussi sombre que ses cheveux, qui commencent au-dessus du cadre : la profondeur suffit)
SANS_COULEUR = {'pro-kofi'}
planche, entete, corps = [], [], b''
for nom, v in sorted(D.items()):
    P = np.array(v['pts']).reshape(-1, 2); z0, z1, y0, y1 = v['cadre']
    q = np.stack([(z1 - P[:, 0]) / (z1 - z0), (y1 - P[:, 1]) / (y1 - y0)], 1)           # 0..1 dans le cadre, l'image vue de face
    rgb = np.array(v['nue'], np.uint8).reshape(N, N, 4)[..., :3]; pr = np.array(v['prof'], np.float32).reshape(N, N, 4); X = pr[..., 0]
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32); px = (q * N).astype(np.int32)
    ov = np.zeros((N, N), np.uint8); cv2.fillPoly(ov, [px[OVALE]], 255); co = np.zeros((N, N), np.uint8); cv2.fillPoly(co, [cv2.convexHull(px[COEUR_ETROIT if nom in MECHES else COEUR])], 255)
    # 1. la couleur : la peau autour des joues et du front
    ech = [px[i] for i in (50, 280, 101, 330, 151, 108, 337, 205, 425, 187, 411)]
    ref = np.median(np.array([np.median(lab[max(0, y - 4):y + 5, max(0, x - 4):x + 5].reshape(-1, 3), 0) for x, y in ech]), 0)
    dL, dC = lab[..., 0] - ref[0], np.hypot(lab[..., 1] - ref[1], lab[..., 2] - ref[2])
    seuil = max(20, ref[0] * .28)
    hors = ((dL < -seuil) | (dL > 70) | (dC > 26)).astype(np.uint8) * 255
    # (sous le nez la couleur ne dit plus rien : une barbe n'est pas une meche)
    hors[px[2][1]:] = 0
    if nom in SANS_COULEUR: hors[:] = 0
    # 2. la profondeur : ce qui depasse du visage sur moins de 2 cm de large (une meche)
    r = int(.011 / (z1 - z0) * N); k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    saillie = X - cv2.morphologyEx(X, cv2.MORPH_OPEN, k)
    # 3. une marche nette dans la profondeur (le bord d'une tresse, d'un bandeau)
    gx, gy = cv2.Sobel(X, cv2.CV_32F, 1, 0, ksize=3) / 8 / ((z1 - z0) / N), cv2.Sobel(X, cv2.CV_32F, 0, 1, ksize=3) / 8 / ((y1 - y0) / N)
    marche = (np.hypot(gx, gy) > 3.2)
    hors |= ((saillie > .0045) | marche).astype(np.uint8) * 255
    hors[co > 0] = 0
    hors = cv2.morphologyEx(hors, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); hors = cv2.dilate(hors, np.ones((7, 7), np.uint8))
    hors[co > 0] = 0
    # la peau d'un seul tenant autour du nez, et fermee (une tache isolee n'est pas une meche)
    ok = cv2.bitwise_and(ov, 255 - hors); n, et = cv2.connectedComponents(ok); ok = (et == et[px[4][1], px[4][0]]).astype(np.uint8) * 255
    ok = cv2.morphologyEx(ok, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))); ok = cv2.bitwise_and(ok, ov)
    # (un bord doux : on arrondit les dents de scie avant le fondu)
    ok = (cv2.GaussianBlur(ok, (0, 0), 5) > 140).astype(np.uint8) * 255; ok = cv2.bitwise_and(ok, ov)
    n, et = cv2.connectedComponents(255 - ok, connectivity=4); ok = np.where(et == et[0, 0], 0, 255).astype(np.uint8)   # (sans trou)
    # (le fondu : sept millimetres vers l'interieur)
    dist = cv2.distanceTransform(cv2.copyMakeBorder(ok, 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 5)[1:-1, 1:-1] / 11; dist = dist.clip(0, 1)
    a = cv2.GaussianBlur((dist * dist * (3 - 2 * dist) * 255).astype(np.uint8), (0, 0), 1.2)
    cv2.imwrite(f'{OUT}/corps/{nom}.webp', cv2.cvtColor(np.dstack([rgb, a]), cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_WEBP_QUALITY, 88])
    entete.append(nom); peau = cv2.cvtColor(ref.reshape(1, 1, 3).clip(0, 255).astype(np.uint8), cv2.COLOR_LAB2RGB)[0, 0]
    corps += struct.pack('<4f', *v['cadre']) + struct.pack('<4B', *peau, 0) + (q * 65535).round().astype('<u2').tobytes()
    vue = rgb.copy(); vue[a < 128] = (vue[a < 128] * .35 + np.array([40, 60, 255]) * .65).astype(np.uint8); planche.append(np.hstack([rgb, vue]))
    print(nom, 'peau', peau, 'part gardee', round(float((a > 128).sum() / (ov > 0).sum()), 2), os.path.getsize(f'{OUT}/corps/{nom}.webp'), 'o')
J = json.dumps(entete).encode(); J += b' ' * (-len(J) % 4)
open(OUT + '/corps.bin', 'wb').write(struct.pack('<I', len(J)) + J + corps)
if len(sys.argv) > 2: cv2.imwrite(sys.argv[2], cv2.cvtColor(np.vstack([np.hstack(planche[i:i + 4]) for i in range(0, len(planche) - 3, 4)]), cv2.COLOR_RGB2BGR))
