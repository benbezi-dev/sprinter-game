from lettres import *
import base64, json
W,H=1660,2480
navy='#030919'; ivory='#FFF9E6'; gold='#FFBB16'; blue='#1659FF'; red='#FF2637'; aqua='#00DBFC'
put('<defs>')
grad('or',[(0,'FFF7BB'),(15,'FFE56C'),(46,'F69B10'),(51,'CE5C00'),(52,'FFDB54'),(91,'FFFBAC'),(100,'FFA20B')])
grad('argent',[(0,'DFFBFF'),(22,'FFFFFF'),(46,'8EBDDF'),(49,'4877B2'),(50,'E3F8FF'),(69,'FFFFFF'),(100,'9FBFEF')])
grad('feu',[(0,'FFD84E'),(19,'FF9308'),(38,'FFEF98'),(61,'FFF6DA'),(81,'00E7FF'),(100,'3364FF')],1)
put('</defs>')
def glint(x,y,r):
    put(f'<g transform="translate({x} {y}) scale({r/100})">')
    path('M-100 0 Q-6 -4 -4 -12L0 -85 L5 -10 Q6 -4 100 0 Q6 3 6 8 L0 85 L-4 12 Q-6 4 -100 0Z','#FFFFFF')
    put('</g>')
def metal(d,fill,edge,gilt):
    for x,y,c,w in [(-14,28,navy,29),(-14,28,edge,11),(-11,21,navy,14),(-6,13,gilt,7),(-1,4,navy,18),(0,0,'#FFFFFF',5),(0,0,fill,0)]:
        put(f'<g transform="translate({x} {y})">')
        path(d,c,c,w)
        put('</g>')
def arc():
    put('<g id="Finaliste">')
    d=letters('FINALISTE',32,315,1545,12,.14,118,main)
    metal(d,'url(#or)','url(#feu)','#BD6002')
    glint(234,96,67)
    glint(1263,64,71)
    glint(802,31,34)
    put('</g>')
def motion():
    put('<g id="Vitesse">')
    for s,col in enumerate(('#E36F04','#0084C9')):
        if s:put('<g transform="translate(1660 0) scale(-1 1)">')
        for j in range(188):
            y=542+j*7
            for i in range(18):
                x=42+i*14+7*(j%2)
                score=min(1,(x-22-38*(sin(y/104)+1))/210,(y-505)/250,(1828-y)/360)
                if score<.09:continue
                r=.8+2.55*score
                put(f'<circle cx="{x}" cy="{y}" r="{r:.2f}" fill="{col}"/>')
        for x,y,w,h in [(32,876,334,46),(83,813,258,23),(73,924,243,23),(33,1731,323,57),(56,1774,298,23)]:
            path(f'M{x} {y}l{w} {-w*.7}v{h}Z',col)
        if s:put('</g>')
    put('</g>')
motion()
arc()
put('<image id="Stade" x="105" y="272" width="1450" height="1933.333" xlink:href="data:image/png;base64,IMAGE_DATA"/>')
put('<g id="SprinterGame" transform="translate(0 58) skewY(-4)">')
d=letters('SPRINTERGAME',1990,190,1540,10,.23)
metal(d,'url(#argent)','url(#feu)','#1655BB')
glint(340,1991,60)
glint(1408,2175,47)
put('</g>')
path(letters('CHAMPIONNATS DE FRANCE',2302,64,1370,21,.11),navy)
path(letters('VAL-DE-REUIL  •  60 M  •  2026',2401,41,975,22,.12),'#153F86')
path('M130 2403H303L285 2441H113Z',blue)
path('M1354 2403H1527L1509 2441H1337Z',red)
def wrap(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="300mm" height="{300*H/W:.3f}mm" viewBox="0 0 {W} {H}">\n<title>SprinterGame · Finaliste du 60 m · Val-de-Reuil 2026</title>\n'+body+'</svg>'
out=Path('../Impression')
body='\n'.join(design)
def pseudo(n):
    design.clear()
    text=n.upper()
    w=min(1140,sum(small[c][0]+15 for c in text)*1.10)
    put('<g id="Pseudo" transform="translate(0 49) skewY(-4)">')
    d=letters(text,1064,116,w,13,.22)
    path(f'M{830-w/2-41} 1044h{w+119}l-59 151h-{w+119}Z',navy)
    for i,c in enumerate(('#E36F04','#0084C9')):
        x=830-w/2-73 if not i else 830+w/2+90
        path(f'M{x} 1044h20l-59 151h-20Z',c)
    path(d,'#FFFFFF')
    put('</g>')
    return ''.join(design)
Path('noms.json').write_text(json.dumps({n.replace("'",'').replace(' ','-'):wrap(pseudo(n)) for n in pseudos}))
Path('calques.json').write_text(json.dumps([wrap((body[:body.index('</defs>')+7] if 'SprinterGame' in chunk else '')+chunk) for chunk in body.split('<image id="Stade" x="105" y="272" width="1450" height="1933.333" xlink:href="data:image/png;base64,IMAGE_DATA"/>')]))
if __name__=='__main__':
    data=base64.b64encode(Path('Trame-SVG.png').read_bytes()).decode()
    reserve=base64.b64encode(Path('Reserve.png').read_bytes()).decode()
    mask=f'<defs><mask id="fond" maskUnits="userSpaceOnUse" x="0" y="0" width="1660" height="2480"><rect width="1660" height="2480" fill="#fff"/><image x="105" y="272" width="1450" height="1933.333" xlink:href="data:image/png;base64,{reserve}"/></mask></defs>'
    body=body.replace('<g id="Vitesse">',mask+'<g mask="url(#fond)"><g id="Vitesse">').replace('<image id="Stade"','</g><image id="Stade"')
    (out/'Dos-Blanc-Finaliste.svg').write_text(wrap(body.replace('IMAGE_DATA',data)))
