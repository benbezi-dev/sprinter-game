from planches import names
from PIL import Image,ImageChops
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
D=Path('Ecussons et dos')
grid=Image.new('RGB',(2020,1320),'white')
with ZipFile(D/'Ecussons-DTF-blanc.zip','w',compression=ZIP_DEFLATED,compresslevel=2) as z:
    for folder in ['Ecussons 600 ppp','Ecussons 300 ppp','Masques 600 ppp','Masques 300 ppp','Sources SVG']:
        for p in sorted((D/folder).glob('*')):
            if p.suffix in ('.png','.svg'):z.write(p,p.relative_to(D))
    for dpi in [300,600]:
        for idx,name in enumerate(names+['Finaliste']):
            im=Image.open(D/f'Ecussons {dpi} ppp'/f'Ecusson-{name}.png')
            m=Image.open(D/f'Masques {dpi} ppp'/f'Masque-{name}.png')
            assert im.mode=='RGBA' and im.width==round(dpi*10/2.54) and abs(im.info['dpi'][0]-dpi)<.01
            assert m.size==im.size and ImageChops.difference(m,im.getchannel('A')).getbbox() is None
            assert not sum(m.histogram()[1:-1])
            a,b,c,d=im.getbbox()
            assert a>0 and b>0 and c<im.width and d<im.height
            if dpi==600 and idx<8:
                tile=im.resize((450,545),Image.Resampling.LANCZOS)
                grid.paste(tile,(35+idx%4*500,50+idx//4*660),tile)
    grid.save(D/'Huit-ecussons.jpg',quality=97,subsampling=0)
    grid.resize((1060,693),Image.Resampling.LANCZOS).save('/private/tmp/sg-8-ec.png')
    z.write(D/'Huit-ecussons.jpg','Huit-ecussons.jpg')
    z.write(D/'Impression.txt','Impression.txt')
with ZipFile(D/'Ecussons-DTF-blanc.zip') as z:assert z.testzip()==None and len(z.namelist())==47
print('18 motifs, 18 masques, 9 SVG, archive contrôlée')
