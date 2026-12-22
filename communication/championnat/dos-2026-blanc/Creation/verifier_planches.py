from planches import *
def readblocks(src,w,h,dpi,mask):
    bpp=1 if mask else 4
    stride=w*bpp+1
    pending=b''
    count=0
    z=zlib.decompressobj()
    pp=round(dpi/0.0254)
    seen=set()
    with src.open('rb') as f:
        assert f.read(8)==b'\x89PNG\r\n\x1a\n'
        while True:
            n,t=unpack('>I4s',f.read(8))
            data=f.read(n)
            assert unpack('>I',f.read(4))[0]==zlib.crc32(t+data)
            seen.add(t)
            if t==b'IHDR':assert unpack('>IIBBBBB',data)==(w,h,8,0 if mask else 6,0,0,0)
            if t==b'pHYs':assert unpack('>IIB',data)==(pp,pp,1)
            if t==b'iCCP':assert zlib.decompress(data.split(b'\0',1)[1][1:])==profile
            if t==b'IDAT':
                pending+=z.decompress(data)
                size=(len(pending)//stride)*stride
                for off in range(0,size,stride):
                    assert pending[off]==0
                    count+=1
                    yield pending[off+1:off+stride]
                pending=pending[size:]
            if t==b'IEND':break
        assert z.eof and count==h and not pending and not f.read()
        assert {b'IHDR',b'pHYs',b'IDAT',b'IEND'}<=seen
        if not mask:assert b'iCCP' in seen
def verify(cm,dpi,w,h,cols):
    suffix=f'{58}x{cm}cm-{dpi}ppp.png'
    data=readblocks(D/('Dos-Blanc-'+suffix),w,h,dpi,False)
    alpha=readblocks(D/('Masque-'+suffix),w,h,dpi,True)
    rows=8//cols
    for i in range(rows):
        height=round((i+1)*h/rows)-round(i*h/rows)
        sheet=Image.new('RGBA',(w,height))
        for j in range(cols):
            im=load(names[cols*i+j])
            if cols==1:
                im=im.transpose(Image.Transpose.ROTATE_270)
                x=779
            else:
                im=im.crop(im.getbbox())
                x=[69,3600][j]
            sheet.paste(im,(x,(height-im.height)//2))
        for y in range(0,height,128):
            strip=sheet.crop((0,y,w,min(y+128,height)))
            pixels=strip.tobytes()
            assert pixels==b''.join(next(data) for _ in range(strip.height))
            assert pixels[3::4]==b''.join(next(alpha) for _ in range(strip.height))
        print(cm,i+1,'OK',flush=True)
    assert next(data,None)==None and next(alpha,None)==None
if __name__=='__main__':
    verify(240,300,6850,28346,1)
    verify(180,310,7079,21969,2)
