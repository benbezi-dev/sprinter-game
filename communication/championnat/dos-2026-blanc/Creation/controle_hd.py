from planche_hd import *
def verify(file):
    seen=set()
    z=zlib.decompressobj()
    expected=bands()
    rows=0
    pending=b''
    block=next(expected)
    with file.open('rb') as f:
        assert f.read(8)==b'\x89PNG\r\n\x1a\n'
        while True:
            n,t=unpack('>I4s',f.read(8))
            data=f.read(n)
            assert unpack('>I',f.read(4))[0]==zlib.crc32(t+data)
            seen.add(t)
            if t==b'IHDR':assert unpack('>IIBBBBB',data)==(A,B,8,6,0,0,0)
            if t==b'pHYs':assert unpack('>IIB',data)==(23622,23622,1)
            if t==b'iCCP':assert zlib.decompress(data.split(b'\0',1)[1][1:])==profile
            if t==b'IDAT':
                pending+=z.decompress(data)
                while block is not None and len(pending)>=(A*4+1)*len(block):
                    size=(A*4+1)*len(block)
                    result=np.frombuffer(pending[:size],np.uint8).reshape(len(block),1+A*4)
                    assert (result[:,0]==1).all()
                    rgba=result[:,1:].reshape(len(block),A,4)
                    assert np.array_equal(rgba[:,0],block[:,0])
                    assert np.array_equal(rgba[:,1:],block[:,1:]-block[:,:-1])
                    rows+=len(block)
                    pending=pending[size:]
                    block=next(expected,None)
            if t==b'IEND':break
        assert z.eof and rows==B and not pending and not f.read() and block is None
        assert {b'IHDR',b'pHYs',b'IDAT',b'IEND',b'iCCP'}<=seen
    print(rows,'lignes conformes')
verify(out/'Dos-Blanc-58x240cm-600ppp.png')
