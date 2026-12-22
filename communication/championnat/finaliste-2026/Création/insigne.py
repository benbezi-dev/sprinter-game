from pathlib import Path
from fontTools.svgLib.path import parse_path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.basePen import BasePen
from math import sin,cos,pi
root=Path(__file__).resolve().parent
def fmt(x):return str(round(x,2)).removesuffix('.0')
# Construction des lettres du titre
main={
'F':(94,'M0 0H94V30H36V65H82L71 95H36V170H0Z'),
'I':(36,'M0 0H36V170H0Z'),
'N':(111,'M0 0H35L78 91V0H111V170H77L33 80V170H0Z'),
'A':(116,'M0 170L29 0H87L116 170H79L75 138H40L36 170Z M44 108H71L61 30H54Z'),
'L':(90,'M0 0H36V140H90V170H0Z'),
'S':(106,'M0 20L20 0H106V30H36V61L106 89V150L86 170H0V140H70V109L0 81Z'),
'T':(106,'M0 0H106V30H71V170H35V30H0Z'),
'E':(94,'M0 0H94L83 30H36V66H81L70 96H36V140H94L83 170H0Z')}
small={
'A':(82,'M0 100L28 0H54L82 100H60L55 79H27L22 100Z M31 61H51L45 25H37Z'),
'B':(74,'M0 0H59L72 13V40L63 49L74 60V86L60 100H0Z M21 18V40H51V18Z M21 58V82H53V58Z'),
'C':(74,'M0 15L15 0H59L74 15V37H52V19H22V81H52V63H74V85L59 100H15L0 85Z'),
'D':(76,'M0 0H60L76 16V84L60 100H0Z M22 19V81H54V19Z'),
'E':(67,'M0 0H67V19H22V40H60V59H22V81H67V100H0Z'),
'F':(67,'M0 0H67V19H22V41H60V60H22V100H0Z'),
'G':(78,'M0 15L15 0H63L78 15V31H56V19H22V81H56V61H39V44H78V85L63 100H15L0 85Z'),
'H':(76,'M0 0H22V40H54V0H76V100H54V60H22V100H0Z'),
'I':(22,'M0 0H22V100H0Z'),
'L':(64,'M0 0H22V81H64V100H0Z'),
'M':(98,'M0 0H25L49 55L73 0H98V100H77V42L57 86H41L21 42V100H0Z'),
'N':(79,'M0 0H22L58 60V0H79V100H57L21 40V100H0Z'),
'O':(77,'M0 15L15 0H62L77 15V85L62 100H15L0 85Z M22 19V81H55V19Z'),
'P':(74,'M0 0H60L74 14V54L60 68H22V100H0Z M22 19V49H52V19Z'),
'R':(79,'M0 0H61L75 14V49L61 63L79 100H55L38 64H22V100H0Z M22 19V46H53V19Z'),
'S':(74,'M0 14L14 0H74V19H22V37L74 50V86L60 100H0V81H52V64L0 51Z'),
'T':(74,'M0 0H74V19H48V100H26V19H0Z'),
'U':(76,'M0 0H22V81H54V0H76V85L61 100H15L0 85Z'),
'V':(82,'M0 0H23L41 73L59 0H82L54 100H28Z'),
'0':(77,'M0 15L15 0H62L77 15V85L62 100H15L0 85Z M22 19V81H55V19Z'),
'2':(74,'M0 0H60L74 14V51L22 65V81H74V100H0V51L52 37V19H0Z'),
'6':(74,'M0 14L14 0H74V19H22V38H60L74 52V86L60 100H14L0 86Z M22 56V81H52V56Z'),
' ':(34,''),'-':(42,'M0 41H42V59H0Z'),'•':(30,'M0 35H30V65H0Z')}

design=[]
put=design.append
def path(d,f,s=None,w=1):
    stroke=f' stroke="{s}" stroke-width="{w}" stroke-linejoin="round"' if s else ''
    put(f'<path fill="{f}"{stroke} fill-rule="evenodd" d="{d}"/>')
def grad(n,colors,x=0):
    direction='x2="100%" y2="0%"' if x else 'x2="0%" y2="100%"'
    put(f'<linearGradient id="{n}" {direction}>')
    for pos,c in colors:put(f'<stop offset="{pos}%" stop-color="#{c}"/>')
    put('</linearGradient>')
def star(cx,cy,r):
    return 'M'+'L'.join(f'{cx+sin(i*pi/5)*r*(.46 if i%2 else 1):.2f} {cy-cos(i*pi/5)*r*(.46 if i%2 else 1):.2f}' for i in range(10))+'Z'
class Warp(BasePen):
    def __init__(self,fun):
        super().__init__(None)
        self.fun=fun
        self.pen=SVGPathPen(None,ntos=fmt)
    def _moveTo(self,p):
        self.p=p
        self.pen.moveTo(self.fun(*p))
    def _lineTo(self,p):
        x,y=self.p; u,v=p
        pt=self.fun((x+u)/2,(y+v)/2)
        a,b=self.fun(x,y);e,f=self.fun(u,v)
        self.pen.qCurveTo((2*pt[0]-(a+e)/2,2*pt[1]-(b+f)/2),(e,f))
        self.p=p
    def _closePath(self):
        self.pen.closePath()
def letters(msg,y,h,w,gap,skew=0,bend=0,font=small,center=830):
    sx=(w-h*skew)/(sum(font[l][0] for l in msg)+gap*(len(msg)-1))
    sy=h/(170 if font is main else 100)
    start=center-w/2+skew*h
    d=''
    for char in msg:
        cw,outline=font[char]
        def transform(u,v):
            x=start+sx*u-skew*sy*v
            return (x,y+v*sy+bend*((x-830)/800)**2)
        if outline:
            pen=Warp(transform)
            parse_path(outline,pen)
            d+=pen.pen.getCommands()
        start+=sx*(cw+gap)
    return d
navy='#020B23'; gold='url(#or)';white='#FFFAED';blue='#005AFD';red='#EB1620'
put('<defs>')
grad('or',[(0,'B76815'),(16,'FFCB45'),(32,'FFF1A3'),(49,'FBBC32'),(61,'FFF2A5'),(80,'FFBD27'),(100,'B96A10')],1)
grad('medaille',[(0,'FFF4AA'),(48,'FFDA51'),(49,'F9A314'),(100,'FFD754')])
grad('reflet',[(0,'ABC6E6'),(42,'DFEBF8'),(75,'FAFCFF')])
grad('argent',[(0,'FFFFFF'),(46,'FFFCED'),(47,'B3C9E5'),(78,'E9F5FF'),(100,'FFFFFF')])
grad('blason',[(0,'091E59'),(65,'031133'),(100,'01071B')])
grad('bleu',[(0,'009DEF'),(35,'035EED'),(100,'00166F')])
grad('rouge',[(0,'F30317'),(65,'B90813'),(100,'6B0718')])
put('</defs>')
# Corps de l'écusson
shield='M127 1094 Q830 827 1533 1094 L1490 1378 L1280 1590 L830 1796 L380 1590 L170 1378Z'
path(shield,navy,gold,14)
path('M157 1118 Q830 846 1503 1118 L1465 1367 L1266 1570 L830 1768 L394 1570 L195 1367Z','url(#blason)','#C48421',4)
for i,col in enumerate(('url(#bleu)','url(#rouge)')):
    if i:put('<g transform="translate(1660 0) scale(-1 1)">')
    path('M239 1418L398 1563L778 1736L560 1610L410 1553Z',col)
    path('M345 1518L403 1559L677 1689L410 1552Z',gold)

    if i:put('</g>')
duo=(root/'Duo.svg').read_text()
duo=duo[duo.index('<path'):duo.rindex('</svg>')]
path('M570 767H1080V897H570Z',navy)
put('<g id="Duo" transform="translate(103 5) scale(.947)">'+duo+'</g>')
# Bandeau principal
put('<g id="Finaliste">')
banner='M76 923 Q830 687 1644 940 L1570 1309 Q830 1057 12 1321Z'
path(banner,navy,gold,12)
path('M94 941 Q830 707 1616 954 L1612 969 Q830 729 92 956Z',gold)
path('M48 1280 Q830 1034 1550 1274 L1546 1290 Q830 1057 45 1297Z','#19499A')
headline=letters('FINALISTE',871,244,1462,12,.17,116,main)
for j in range(28,0,-3):
    put(f'<g transform="translate({-j*.26} {j})">')
    path(headline,'#143C86' if j>11 else '#3863AB',navy if j==28 else None,6)
    put('</g>')
path(headline,'url(#argent)',navy,9)
put(f'<defs><clipPath id="lettres"><path d="{headline}" clip-rule="evenodd"/></clipPath></defs>')
put('<g clip-path="url(#lettres)">')
path('M0 802H1660V1094Q830 866 0 1094Z',white)
path('M0 1094Q830 866 1660 1094V1320H0Z','url(#reflet)')
put('</g>')
path(headline,'none',white,3)
put('</g>')
put('<g id="France">')
path(letters('CHAMPIONNATS DE FRANCE',1218,65,1222,14,.08,122),white)
path('M252 1380 Q830 1234 1408 1380 Q830 1272 252 1380Z',gold)
path(letters('SPRINTERGAME',1394,90,910,9,.14),'url(#medaille)')
path(letters('VAL-DE-REUIL • 2026',1520,42,678,22),white)
for i,col in enumerate((blue,red)):
    if i:put('<g transform="translate(1660 0) scale(-1 1)">')
    path(star(309,1432,33),gold)
    path('M573 1605L793 1708L793 1605Z',col)
    path('M580 1605L784 1686L784 1605Z','#0055EB' if not i else '#F82229')
    if i:put('</g>')
path('M798 1605H862V1710L830 1725L798 1710Z',white)
put('</g>')
svg='<svg xmlns="http://www.w3.org/2000/svg" width="300mm" height="328.92mm" viewBox="0 0 1660 1820">\n<title>Finaliste · Championnats de France · SprinterGame · Val-de-Reuil 2026</title>\n'+'\n'.join(design)+'</svg>'
Path('Finaliste-SprinterGame.svg').write_text(svg)
