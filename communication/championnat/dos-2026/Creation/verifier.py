from pathlib import Path
from PIL import Image,ImageChops
from zipfile import ZipFile, ZIP_STORED
files=list(Path('Impression').glob('*.png'))+list(Path('Personnalises').glob('*.png'))
assert len(files)==9
for p in files:
    a=Image.open(p)
    b=Image.open(Path('Technique')/p.name.replace('Dos-','Blanc-'))
    assert a.size==b.size==(3543,5293) and a.mode=='RGBA' and b.mode=='L'
    assert abs(a.info['dpi'][0]-300)<0.1 and abs(b.info['dpi'][0]-300)<0.1
    assert ImageChops.difference(a.getchannel('A'),b).getbbox()==None
print('9 masques conformes')
with ZipFile('Dos-SprinterGame-Trame-fine.zip','w',compression=ZIP_STORED) as z:
    for folder in ('Impression','Technique','Personnalises'):
        for p in sorted(Path(folder).glob('*')):
            if p.suffix in ('.png','.svg'):z.write(p)
    z.write('Lire-avant-impression.txt')
    z.write('Collection.jpg')
with ZipFile('Dos-SprinterGame-Trame-fine.zip') as z:assert z.testzip()==None and len(z.namelist())==22
print('Archive vérifiée')
