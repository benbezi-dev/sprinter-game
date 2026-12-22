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
small.update({'K':(80,'M0 0H22V40L53 0H79L44 45L80 100H54L30 62L22 72V100H0Z'),
'Y':(82,'M0 0H24L41 40L58 0H82L52 61V100H30V61Z'),
'J':(70,'M0 63H22V81H48V0H70V85L55 100H15L0 85Z'),
'Z':(75,'M0 0H75V18L28 81H75V100H0V82L47 19H0Z'),
'1':(45,'M0 15L23 0H45V100H23V23L0 37Z'),
'7':(72,'M0 0H72V19L39 100H15L48 19H0Z'),
'9':(74,'M0 14L14 0H60L74 14V86L60 100H0V81H52V62H14L0 48Z M22 19V44H52V19Z'),
"'":(22,'M0 0H22L14 32H0Z')})
pseudos=["971'gee",'Andiii','Simi','Mickael ZEZE','Nazarii','Lab1','Jodyteacher','Lise']
