from duos import *
def rows():
    pending=b''
    z=zlib.decompressobj()
    seen=set()
    pp=round(dpi/.0254)
    step=4*W+1
    with dest.open('rb') as f:
        assert f.read(8)==b'\x89PNG\r\n\x1a\n'
        while True:
            n,t=unpack('>I4s',f.read(8))
            data=f.read(n)
            assert unpack('>I',f.read(4))[0]==zlib.crc32(t+data)
            seen.add(t)
            if t==b'IHDR':assert unpack('>IIBBBBB',data)==(W,H,8,6,0,0,0)
            if t==b'pHYs':assert unpack('>IIB',data)==(pp,pp,1)
            if t==b'iCCP':assert zlib.decompress(data.split(b'\0',1)[1][1:])==profile
            if t==b'IDAT':
                pending+=z.decompress(data)
                size=len(pending)//step*step
                if size:
                    scan=np.frombuffer(pending[:size],np.uint8).reshape(-1,step)
                    assert np.all(scan[:,0]==1)
                    pixels=scan[:,1:].reshape(-1,W,4)
                    yield from np.cumsum(pixels,axis=1,dtype=np.uint8)
                    pending=pending[size:]
            if t==b'IEND':break
        assert z.eof and not pending and not f.read()
        assert {b'IHDR',b'pHYs',b'IDAT',b'IEND',b'iCCP'}<=seen
stream=rows()
previous=0
for i,k in enumerate(names):
    end=round((i+1)*H/8)
    h=end-previous
    badge=Image.open(D/f'Ecussons {dpi} ppp'/f'Ecusson-{k}.png')
    y=(h-badge.height)//2
    emblem=np.array(badge)
    ref=np.zeros((h,badge.width,4),np.uint8)
    ref[y:y+badge.height]=emblem
    if dpi==600:
        orig=source('master').copy()
        orig[top:bottom]=source(k)
    else:orig=np.array(load(k))
    p=np.zeros((h,bH,4),np.uint8)
    for idx in range(h):
        line=next(stream)
        assert not line[:margin].any() and not line[margin+bH:x2].any() and not line[x2+eW:].any()
        assert np.array_equal(line[x2:x2+eW],ref[idx])
        p[idx]=line[margin:margin+bH]
    back=np.rot90(p,1)
    assert np.array_equal(back[:,:min(bW,h)],orig[:,:min(bW,h)])
    if h<bW:assert not orig[:,h:].any()
    if h>bW:assert not back[:,bW:].any()
    print(k,'OK',flush=True)
    del orig,p,back
    previous=end
assert next(stream,None) is None
print(dest,H,'lignes OK')
