"""Planche et contrôle. Un dos et un écusson du même joueur sur chaque rangée."""
from planche_hd import names,source,profile,top,bottom,chunk
from planches import load
from PIL import Image,ImageChops
from pathlib import Path
from struct import pack,unpack
import numpy as np
import sys,zlib
D=Path('Ecussons et dos')
dpi=int(sys.argv[1])
assert dpi in (600,300)
W,H=round(58*dpi/2.54),round(240*dpi/2.54)
bW,bH=(7087,10588) if dpi==600 else (3543,5293)
eW=round(10*dpi/2.54)
margin=(W-bH-eW)//3
x2=W-margin-eW
assert margin*25.4/dpi>10
dest=D/'Planches'/f'Dos-et-ecussons-58x240cm-{dpi}ppp.png'
def strips(preview=False):
    if dpi==600: base=np.rot90(source('master'),3).copy()
    if preview:
        montage=Image.new('RGB',(800,round(800*H/W)),'white')
    previous=0
    for i,k in enumerate(names):
        end=round((i+1)*H/8)
        height=end-previous
        patch=Image.open(D/f'Ecussons {dpi} ppp'/f'Ecusson-{k}.png')
        assert patch.width==eW and patch.info['icc_profile']==profile
        if dpi==600:
            base[:,bH-bottom:bH-top]=np.rot90(source(k),3)
            back=base[:height]
        else:
            back=np.array(load(k).transpose(Image.Transpose.ROTATE_270))
        assert not back[:round(.48*dpi/2.54),:,3].any()
        assert not back[-round(.48*dpi/2.54):,:,3].any()
        y=(height-patch.height)//2
        badge=np.array(patch)
        assert patch.height<height and back.shape[0]<=height
        print(dpi,i+1,k,flush=True)
        for t in range(0,height,96):
            n=min(96,height-t)
            data=np.zeros((n,W,4),dtype=np.uint8)
            part=back[t:t+n]
            data[:len(part),margin:margin+bH]=part
            a=max(y,t); b=min(t+n,y+patch.height)
            if a<b:data[a-t:b-t,x2:x2+eW]=badge[a-y:b-y]
            yield data
        if preview:
            for picture,x,by in [(Image.fromarray(back),margin,previous),(patch,x2,previous+y)]:
                tile=picture.resize((round(800*picture.width/W),round(800*picture.height/W)),Image.Resampling.LANCZOS)
                montage.paste(tile,(round(x*800/W),round(by*800/W)),tile)
        previous=end
    if preview:montage.save(D/f'Apercu-planche-{dpi}ppp.jpg',quality=96,subsampling=0)
def write():
    with dest.open('wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        chunk(f,b'IHDR',pack('>IIBBBBB',W,H,8,6,0,0,0))
        pp=round(dpi/.0254)
        chunk(f,b'pHYs',pack('>IIB',pp,pp,1))
        chunk(f,b'iCCP',b'sRGB\x00\x00'+zlib.compress(profile))
        z=zlib.compressobj(2)
        for a in strips(True):
            packet=np.empty((len(a),1+W*4),np.uint8)
            packet[:,0]=1
            packet[:,1:5]=a[:,0]
            np.subtract(a[:,1:],a[:,:-1],out=packet[:,5:].reshape(len(a),W-1,4))
            comp=z.compress(packet)
            if comp:chunk(f,b'IDAT',comp)
        chunk(f,b'IDAT',z.flush())
        chunk(f,b'IEND')
if __name__=='__main__':write()
