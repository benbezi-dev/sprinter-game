from insigne import *
small.update({'K':(80,'M0 0H22V40L53 0H79L44 45L80 100H54L30 62L22 72V100H0Z'),
'Y':(82,'M0 0H24L41 40L58 0H82L52 61V100H30V61Z'),
'J':(70,'M0 63H22V81H48V0H70V85L55 100H15L0 85Z'),
'Z':(75,'M0 0H75V18L28 81H75V100H0V82L47 19H0Z'),
'1':(45,'M0 15L23 0H45V100H23V23L0 37Z'),
'7':(72,'M0 0H72V19L39 100H15L48 19H0Z'),
'9':(74,'M0 14L14 0H60L74 14V86L60 100H0V81H52V62H14L0 48Z M22 19V44H52V19Z'),
"'":(22,'M0 0H22L14 32H0Z')})
pseudos=["971'gee",'Barnabe','Simi','Mickael ZEZE','Nazarii','Lab1','Jodyteacher','Lise']
for pseudo in pseudos:
    nom=pseudo.upper()
    design.clear()
    d=letters(nom,29,121,min(1294,sum(small[c][0]+15 for c in nom)*1.32),15,.14)
    put('<g id="Pseudo">')
    path(d,navy,navy,23)
    path(d,white,white,2)
    for i,c in enumerate(('#1567F9','#F52638')):
        x=(1660-min(1294,sum(small[l][0]+15 for l in nom)*1.32))/2
        if not i:x-=53
        else:x+=1660-2*x+33
        for j in range(3):
            off=x+(j*34 if i else -j*34)
            path(f'M{off+15} 36h23l-16 106h-23Z',c if j!=1 else gold,navy,7)
    put('</g>')
    new=svg.replace('328.92mm','363.25mm').replace('0 0 1660 1820','0 -190 1660 2010').replace('</svg>','<g transform="translate(0 -190)">'+''.join(design)+'</g></svg>')
    fname=pseudo.replace("'",'').replace(' ','-')
    Path('../Personnalises/'+fname+'.svg').write_text(new)
