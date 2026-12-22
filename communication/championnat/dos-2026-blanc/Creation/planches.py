"""Planche continue à partir des 8 PNG de production. Pillow. Pas de redimensionnement."""
from PIL import Image,ImageChops
from pathlib import Path
from struct import pack,unpack
import zlib,math,sys
D=Path('Planches 58 cm')
D.mkdir(exist_ok=True)
names=['Jodyteacher','Simi','Andiii','971gee','Mickael-ZEZE','Nazarii','Lab1','Lise']
def load(n):
    im=Image.open('Personnalises/Dos-Blanc-'+n+'.png')
    assert im.mode=='RGBA' and im.size==(3543,5293) and im.getbbox()==(62,57,3471,5212)
    assert abs(im.info['dpi'][0]-300)<.01
    return im
profile=load(names[0]).info['icc_profile']
def chunk(f,t,data=b''):
    f.write(pack('>I',len(data))+t+data+pack('>I',zlib.crc32(t+data)))
class PNG:
    def __init__(self,file,w,h,dpi,mask=False):
        self.f=f=open(file,'wb')
        f.write(b'\x89PNG\r\n\x1a\n')
        chunk(f,b'IHDR',pack('>IIBBBBB',w,h,8,0 if mask else 6,0,0,0))
        pp=round(dpi/0.0254)
        chunk(f,b'pHYs',pack('>IIB',pp,pp,1))
        if not mask:chunk(f,b'iCCP',b'sRGB\x00\x00'+zlib.compress(profile))
        self.z=zlib.compressobj(3)
    def write(self,img):
        b=img.tobytes()
        stride=len(b)//img.height
        block=self.z.compress(b''.join(b'\x00'+b[i:i+stride] for i in range(0,len(b),stride)))
        if block:chunk(self.f,b'IDAT',block)
    def close(self):
        chunk(self.f,b'IDAT',self.z.flush())
        chunk(self.f,b'IEND')
        self.f.close()
def layout(long):
    dpi=300 if long else 310
    cm=240 if long else 180
    cols=1 if long else 2
    W,H=round(58*dpi/2.54),round(cm*dpi/2.54)
    rows=8//cols
    bottoms=[round(i*H/rows) for i in range(rows+1)]
    stem=f'58x{cm}cm-{dpi}ppp'
    print(stem,W,H,flush=True)
    file=D/('Dos-Blanc-'+stem+'.png')
    mask=D/('Masque-'+stem+'.png')
    png=PNG(file,W,H,dpi)
    alpha=PNG(mask,W,H,dpi,True)
    pw=700
    ph=round(pw*H/W)
    preview=Image.new('RGB',(pw,ph),'white')
    extents=[]
    for i in range(rows):
        section=Image.new('RGBA',(W,bottoms[i+1]-bottoms[i]))
        for j in range(cols):
            name=names[i*cols+j]
            im=load(name)
            assert im.info['icc_profile']==profile
            if long:im=im.transpose(Image.Transpose.ROTATE_270)
            else:im=im.crop(im.getbbox())
            x=(round(W*(2*j+1)/2/cols)-im.width//2) if long else (W//2-61-im.width if j==0 else W//2+61)
            y=(section.height-im.height)//2
            assert x>=0 and y>=0 and x+im.width<=W and y+im.height<=section.height
            section.paste(im,(x,y))
            a,b,c,d=im.getbbox()
            extents.append((x+a,y+bottoms[i]+b,x+c,y+bottoms[i]+d))
            restored=section.crop((x,y,x+im.width,y+im.height))
            if long: restored=restored.transpose(Image.Transpose.ROTATE_90)
            original=load(name)
            if not long:original=original.crop(original.getbbox())
            assert restored.tobytes()==original.tobytes()
            del original,restored,im
        for top in range(0,section.height,128):
            band=section.crop((0,top,W,min(top+128,section.height)))
            png.write(band)
            alpha.write(band.getchannel('A'))
        y0,y1=round(i*ph/rows),round((i+1)*ph/rows)
        small=section.resize((pw,y1-y0),Image.Resampling.LANCZOS)
        preview.paste(small,(0,y0),small)
        del section
        print(i+1,rows,flush=True)
    png.close()
    alpha.close()
    gaps=[]
    for k,(x,y,r,b) in enumerate(extents):
        assert min(x,y,W-r,H-b)>0
        for xx,yy,rr,bb in extents[:k]:
            gaps.append(max(xx-r,x-rr,yy-b,y-bb))
    print('Espace minimal (mm)',min(gaps)*25.4/dpi,flush=True)
    assert min(gaps)*25.4/dpi>=9.8
    preview.save(D/('Apercu-'+stem+'.jpg'),quality=96,subsampling=0)
if __name__=='__main__':
    layout(sys.argv[1]=='240')
