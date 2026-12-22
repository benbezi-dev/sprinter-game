"""Planche transparente en continu, filtre PNG Sub, données et zones de coupe vérifiées."""
from pathlib import Path
import zlib, numpy as np, json, os
from struct import pack,unpack
from PIL import Image
from planches import names, chunk, profile
work=Path('/private/tmp/sg-dtf-600')
out=Path('Haute definition')
A,B=13701,56693
meta=json.loads((work/'coords.json').read_text())
W,H,top,bottom=[meta[s] for s in ('W','H','y0','y1')]
assert (W,H,top,bottom)==(7087,10588,4080,5424)
def source(k):
    if k=='master':
        return np.memmap(work/(k+'.rgba'),np.uint8,'r',shape=(H,W,4))
    return np.memmap(work/(k+'.rgba'),np.uint8,'r',shape=(bottom-top,W,4))
def bands():
    master=source('master')
    prep=np.zeros((W,A,4),np.uint8)
    x=(A-H)//2
    prep[:,x:x+H]=np.rot90(master,3)
    prev=0
    for i,k in enumerate(names):
        y=round((i+1)*B/8)-round(i*B/8)
        row=prep[:y]
        p=source(k)
        for s in (slice(0,4),slice(-4,None)):
            diff=p[s].astype(np.int16)-master[top:bottom][s]
            assert np.max(np.abs(diff))<=1 and not diff[:,:,3].any()
        row[:,x+H-bottom:x+H-top]=np.rot90(p,3)[:y]
        ink=np.where(row[:,:,3].any(axis=1))[0]
        assert ink[0]>=114 and y-ink[-1]>=114
        print(k,y,ink[0],y-ink[-1],flush=True)
        for t in range(0,y,96):
            yield row[t:t+96]
        prev+=y
    assert prev==B
def make(file):
    with open(file,'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        chunk(f,b'IHDR',pack('>IIBBBBB',A,B,8,6,0,0,0))
        chunk(f,b'pHYs',pack('>IIB',23622,23622,1))
        chunk(f,b'iCCP',b'sRGB\x00\x00'+zlib.compress(profile))
        z=zlib.compressobj(2)
        for a in bands():
            packet=np.empty((len(a),1+A*4),np.uint8)
            packet[:,0]=1
            packet[:,1:5]=a[:,0]
            np.subtract(a[:,1:],a[:,:-1],out=packet[:,5:].reshape(len(a),A-1,4))
            comp=z.compress(packet)
            if comp:chunk(f,b'IDAT',comp)
        chunk(f,b'IDAT',z.flush())
        chunk(f,b'IEND')
if __name__=='__main__':
    make(out/'Dos-Blanc-58x240cm-600ppp.png')
