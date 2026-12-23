#!/usr/bin/env python3
"""MON VISAGE : les deux petits reseaux de MediaPipe (Google, licence Apache 2.0) mis au format du jeu.

  /Volumes/MUSIQUE/BENBEZI/.venv-biomeca/bin/python tools/visage/convertir-modeles.py

Le paquet Python mediapipe 0.10.15 contient face_detection_short_range.tflite (ou est le visage) et face_landmark.tflite
(468 reperes). La version web de MediaPipe pese 18 Mo et demande iOS 16.4 ; ces deux reseaux n'ont que sept sortes de
couches, que src/game/visage/reseau.ts sait calculer. On garde les poids tels quels (float16) et on ecrit le graphe en JSON.
Fichier : u32 longueur du JSON, le JSON complete a 4 octets, puis les poids.
"""
import json, os, struct, sys
import numpy as np
import mediapipe
from mediapipe.tasks.metadata import schema_py_generated as S

ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '../../src/assets/visage')
MP = os.path.join(os.path.dirname(mediapipe.__file__), 'modules')
NOMS = {v: k for k, v in vars(S.BuiltinOperator).items() if not k.startswith('_')}
ACT = {0: '', 1: 'relu', 3: 'relu6'}

def convertir(source, sortie):
    m = S.ModelT.InitFromObj(S.Model.GetRootAsModel(open(source, 'rb').read(), 0)); g = m.subgraphs[0]
    brut = lambda i: None if m.buffers[g.tensors[i].buffer].data is None else bytes(bytearray(m.buffers[g.tensors[i].buffer].data))
    forme = lambda i: [int(x) for x in (g.tensors[i].shape if g.tensors[i].shape is not None else [])]
    alias, poids, blob, couches = {}, {}, bytearray(), []
    def constante(i):                      # un tenseur de poids, en float16
        i = int(alias.get(i, i))
        if i in poids: return True
        b = brut(i)
        if not b: return False
        t = g.tensors[i]
        a = np.frombuffer(b, {0: np.float32, 1: np.float16, 2: np.int32}[t.type])
        if t.type == 2: poids[i] = {'i': a.tolist()}; return True
        a = a.astype(np.float16); poids[i] = {'o': len(blob) // 2, 'n': int(a.size), 'f': forme(i)}; blob.extend(a.tobytes()); return True
    for o in g.operators:
        c = m.operatorCodes[o.opcodeIndex]; nom = NOMS[max(c.builtinCode, c.deprecatedBuiltinCode)]
        if nom == 'DEQUANTIZE': alias[int(o.outputs[0])] = int(o.inputs[0]); continue
        op = o.builtinOptions; e = [alias.get(int(i), int(i)) for i in o.inputs]
        for i in e: constante(i)
        L = {'t': nom, 'e': e, 's': int(o.outputs[0]), 'f': forme(o.outputs[0])}
        if nom in ('CONV_2D', 'DEPTHWISE_CONV_2D'):
            assert op.dilationHFactor in (0, 1) and op.dilationWFactor in (0, 1), 'dilatation'
            L.update(pas=[int(op.strideH), int(op.strideW)], bord='same' if op.padding == 0 else 'valid', a=ACT[op.fusedActivationFunction])
            if nom[0] == 'D': assert forme(o.outputs[0])[3] == forme(o.inputs[0])[3], 'multiplicateur'
        elif nom == 'MAX_POOL_2D': L.update(pas=[int(op.strideH), int(op.strideW)], k=[int(op.filterHeight), int(op.filterWidth)], bord='same' if op.padding == 0 else 'valid')
        elif nom == 'ADD': L['a'] = ACT[op.fusedActivationFunction]
        elif nom == 'CONCATENATION': L['axe'] = int(op.axis)
        couches.append(L)
    J = json.dumps({'entree': int(g.inputs[0]), 'forme': forme(g.inputs[0]), 'sorties': [int(i) for i in g.outputs], 'poids': poids, 'couches': couches}, separators=(',', ':')).encode()
    J += b' ' * (-len(J) % 4)
    os.makedirs(SORTIE, exist_ok=True)
    with open(os.path.join(SORTIE, sortie), 'wb') as f: f.write(struct.pack('<I', len(J)) + J + bytes(blob))
    print(sortie, os.path.getsize(os.path.join(SORTIE, sortie)), 'octets,', len(couches), 'couches', sorted({c['t'] for c in couches}))

convertir(f'{MP}/face_detection/face_detection_short_range.tflite', 'detecteur.bin')
convertir(f'{MP}/face_landmark/face_landmark.tflite', 'reperes.bin')

# Les triangles du visage : ceux du maillage de MediaPipe, plus les yeux et la bouche qu'il laisse ouverts
from mediapipe.python.solutions import face_mesh_connections as F
import inspect
txt = inspect.getsource(F); bloc = txt[txt.index('FACEMESH_TESSELATION'):]
import re
ar = [tuple(map(int, x)) for x in re.findall(r'\((\d+),\s*(\d+)\)', bloc)]
tri = []
for i in range(0, len(ar), 3):
    s = sorted({*ar[i], *ar[i + 1], *ar[i + 2]}); assert len(s) == 3, (i, ar[i:i + 3]); tri.append([ar[i][0], ar[i][1], ar[i + 1][1]])
def ruban(bas, haut):                      # ferme une boucle : deux lignes qui partagent leurs extremites
    T, i, j = [], 0, 0
    while i < len(bas) - 1 or j < len(haut) - 1:
        if j == len(haut) - 1 or (i < len(bas) - 1 and i / (len(bas) - 1) <= j / (len(haut) - 1)): T.append([bas[i], bas[i + 1], haut[j]]); i += 1
        else: T.append([bas[i], haut[j + 1], haut[j]]); j += 1
    return [t for t in T if len(set(t)) == 3]
tri += ruban([33, 7, 163, 144, 145, 153, 154, 155, 133], [33, 246, 161, 160, 159, 158, 157, 173, 133])
tri += ruban([263, 249, 390, 373, 374, 380, 381, 382, 362], [263, 466, 388, 387, 386, 385, 384, 398, 362])
tri += ruban([78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308], [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308])
# (chaque arete interieure doit servir a deux triangles : le visage est alors plein, sans trou)
from collections import Counter
ar2 = Counter(tuple(sorted(p)) for t in tri for p in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])))
bord = [a for a, n in ar2.items() if n == 1]; assert max(ar2.values()) == 2, ar2.most_common(3)
ovale = [[a, b] for a, b in bord]; suite = [ovale[0][0], ovale[0][1]]; reste = ovale[1:]
while reste:
    k = next(i for i, p in enumerate(reste) if suite[-1] in p); p = reste.pop(k); suite.append(p[1] if p[0] == suite[-1] else p[0])
assert suite[0] == suite[-1] and len(suite) == 37, len(suite)
with open(os.path.join(ICI, '../../src/game/visage/maillage.ts'), 'w') as f:
    f.write('// ECRIT PAR tools/visage/convertir-modeles.py — ne pas retoucher. Le maillage des 468 reperes (MediaPipe, Apache 2.0),\n// yeux et bouche refermes : trois indices par triangle ; puis le tour du visage, dans l\'ordre.\n')
    f.write('export const TRIANGLES = new Uint16Array([' + ','.join(str(i) for t in tri for i in t) + ']);\n')
    f.write('export const OVALE = [' + ','.join(map(str, suite[:-1])) + '];\n')
print(len(tri), 'triangles ; ovale', len(suite) - 1, 'points')
