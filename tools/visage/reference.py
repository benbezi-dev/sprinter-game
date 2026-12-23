"""MON VISAGE : les reperes de MediaPipe sur des images, pour verifier-modeles.mjs.  reference.py <sortie> <image>[@x,y,l,h] ..."""
import json, os, sys
import cv2, numpy as np, mediapipe as mp
S = sys.argv[1]; os.makedirs(S, exist_ok=True)
fm = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, refine_landmarks=False, min_detection_confidence=.5)
for a in sys.argv[2:]:
    f, _, c = a.partition('@'); im = cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2RGB)
    if c: x, y, l, h = map(int, c.split(',')); im = im[y:y + h, x:x + l].copy()
    r = fm.process(im); H, L = im.shape[:2]; nom = os.path.splitext(os.path.basename(f))[0] + ('-' + c.replace(',', '_') if c else '')
    pts = [[p.x * L, p.y * H] for p in r.multi_face_landmarks[0].landmark] if r.multi_face_landmarks else None
    np.dstack([im, np.full((H, L), 255, np.uint8)]).tofile(f'{S}/{nom}.rgba.bin'); json.dump({'nom': nom[-14:], 'l': L, 'h': H, 'pts': pts}, open(f'{S}/{nom}.rgba.json', 'w'))
