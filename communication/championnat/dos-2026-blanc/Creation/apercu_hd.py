from planche_hd import *
grid=Image.new('RGB',(1760,1350),'white')
sheet=Image.new('RGB',(800,round(B*800/A)),'white')
for i,name in enumerate(names):
    arr=np.array(source('master'))
    arr[top:bottom]=source(name)
    tile=Image.fromarray(arr).resize((432,645), Image.Resampling.LANCZOS)
    grid.paste(tile,(4+(i%4)*440,15+(i//4)*675),tile)
    rotated=tile.transpose(Image.Transpose.ROTATE_270).resize((round(H*800/A),round(W*800/A)),Image.Resampling.LANCZOS)
    sheet.paste(rotated,((800-rotated.width)//2,round(sheet.height*i/8)),rotated)
grid.save(out/'Huit-dos-600ppp.jpg', quality=96,subsampling=0)
sheet.save(out/'Apercu-planche-600ppp.jpg',quality=96,subsampling=0)
grid.resize((1040,798),Image.Resampling.LANCZOS).save(work/'catalogue.png')
