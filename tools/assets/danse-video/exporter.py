import numpy as np, json, os
D=os.environ['DANSE_DOSSIER']+'/'
F=np.load(D+'fit2.npz'); noms=list(F['noms']); par=F['par']; Ql=F['Ql']; tr=F['tr']; N=len(Ql); C=json.load(open(D+'reglages.json')) if os.path.exists(D+'reglages.json') else {}
CUT=C.get('coupes',[0,113,223,N])
ix={n:i for i,n in enumerate(noms)}; P=F['P']
from math import pi
dirn=lambda a,b:(P[:,ix[b]]-P[:,ix[a]])/np.linalg.norm(P[:,ix[b]]-P[:,ix[a]],axis=1,keepdims=True)
def rot(q,v):
    u=q[:,:3]; v=np.broadcast_to(v,u.shape); t=2*np.cross(u,v); return v+q[:,3:]*t+np.cross(u,t)
qp=Ql[:,ix['pelvis']]; M=json.load(open(D+'meshy.json')); r0=np.array([o for o in M['os'] if o['nom']=='pelvis'][0]['r']); c0=np.array([[-r0[0],-r0[1],-r0[2],r0[3]]])
def mul(a,b):
    ax,ay,az,aw=a.T; bx,by,bz,bw=b.T
    return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],1)
qd=mul(qp,np.repeat(c0,N,0))                      # rotation du bassin depuis le repos (monde)
ys=[]
for c,s in(('l',1),('r',-1)):
    h=rot(qd,np.array([s*.089,-.052,0.])); che=h+.386*dirn('thigh_'+c,'calf_'+c)+.386*dirn('calf_'+c,'foot_'+c); ba=che+.155*dirn('foot_'+c,'ball_'+c)
    ys+= [che[:,1]-.078, ba[:,1]+.002]
ys=np.stack(ys,1); bas=-ys.min(1)                  # hauteur du bassin du jeu pour que l'appui touche
def lis(x,s,c=CUT):
    o=x.copy(); g=np.exp(-.5*(np.arange(-8,9)/s)**2); g/=g.sum()
    for k in range(len(c)-1):
        y=x[c[k]:c[k+1]]; y=np.concatenate([np.repeat(y[:1],8,0),y,np.repeat(y[-1:],8,0)]); o[c[k]:c[k+1]]=np.convolve(y,g,'valid') if y.ndim==1 else np.stack([np.convolve(y[:,i],g,'valid') for i in range(y.shape[1])],1)
    return o
dh=lis(bas-.902+.0,1.2)
print('hauteur du bassin (jeu) par plan',[(round(float(dh[a:b].mean()),3),round(float(dh[a:b].min()),3)) for a,b in zip(CUT,CUT[1:])])
k=1/.829;   # (le bassin en longueurs de hanche : ecrire-clip.mjs le met a l'echelle du squelette du fichier)
pel=np.zeros((N,3)); pel[:,1]=dh*k
pl=[]
for a,b in zip(CUT,CUT[1:]):
    m=tr[a:b].mean(0); pl.append(m.tolist()); pel[a:b,0]=(tr[a:b,0]-m[0])*k; pel[a:b,2]=(tr[a:b,2]-m[2])*k
pel=np.stack([lis(pel[:,i],1.2) for i in range(3)],1)
# LE JEU DESSINE SES CORPS EN MIROIR (vedette-3d.ts, « le repere du coureur est un miroir ») : pour qu'a l'ecran il leve la
# meme main que dans la video, le clip est retourne ici — gauche et droite echangees, chaque rotation depuis le repos refletee.
# (l'apercu danse-jeu.html, lui, n'est pas en miroir : son image se retourne a la capture)
if '--sans-miroir' not in __import__('sys').argv:
    R0={o['nom']:np.array(o['r']) for o in M['os']}; J=len(noms); con=lambda q:q*np.array([-1.,-1,-1,1])
    def monde(L):
        W=[None]*J
        for j in range(J): W[j]=L[j] if par[j]<0 else mul(W[par[j]],L[j])
        return W
    Wr=monde([np.tile(R0[n],(N,1)) for n in noms]); W=monde([Ql[:,j] for j in range(J)])
    autre=lambda n: n.replace('_l','_#').replace('_r','_l').replace('_#','_r') if n.endswith(('_l','_r','_l_end','_r_end')) else n
    Wm=[]
    for j,n in enumerate(noms):
        k=ix[autre(n)]; d=mul(W[k],con(Wr[k])); Wm.append(mul(d*np.array([1.,-1,-1,1]),Wr[j]))
    Ql=np.stack([Wm[j] if par[j]<0 else mul(con(Wm[par[j]]),Wm[j]) for j in range(J)],1); pel[:,0]*=-1
p0=np.array([o for o in M['os'] if o['nom']=='pelvis'][0]['t'])
# coupes franches : la derniere image du plan tient jusqu'a 1 ms avant la coupe ; 60 images/s lissees (lisse.py)
from lisse import plan as douceur
FC=C.get('douceur',[4.2,4.5,4.5]); keep=[n for n in noms if not n.endswith('_end') and n!='headfront']
# LA FIN EN BOUCLE (Cant sleep, l'auteur : « joue en boucle le dernier mouvement a la fin ») : apres la derniere image, le
# dernier mouvement repart en arriere jusqu'a `a`, revient a `b`, et ainsi de suite — aller-retour, donc jamais de saut ; le
# lissage arrondit les deux demi-tours. Le clip : la video, le premier retour, UN tour, puis un quart de seconde du tour
# suivant (le raccord de danse-victoire.ts fond deux poses identiques).
if 'boucle' in C:
    a,b=C['boucle']; tour=list(range(a,b))+list(range(b,a,-1)); suite=list(range(b+1))+list(range(b-1,a,-1)); deb=len(suite)
    suite+=tour+tour[:8]; garde=len(suite); suite+=(tour*2)[8:8+40]
    # (le temps ralentit et repart en douceur a chaque demi-tour : la dent de scie est arrondie, les images interpolees)
    g=np.exp(-.5*(np.arange(-10,11)/C.get('demiTour',2.6))**2); g/=g.sum(); x=np.convolve(np.r_[np.arange(-10,0),suite,suite[-1]+np.zeros(10)],g,'valid').clip(0,b)
    i=np.floor(x).astype(int).clip(0,b-1); u=(x-i)[:,None]; q0,q1=Ql[i],Ql[i+1]; q1=q1*np.where((q0*q1).sum(-1,keepdims=True)<0,-1,1)
    Ql=q0+(q1-q0)*u[...,None]; Ql/=np.linalg.norm(Ql,axis=-1,keepdims=True); pel=pel[i]+(pel[i+1]-pel[i])*u; N=len(suite); CUT=[0,N]
    print('phases : intro [0, %.4f], boucle [%.4f, %.4f], clip %.4f s'%(deb/30,deb/30,(deb+len(tour))/30,(garde-1)/30))
t=[]; rotl={n:[] for n in keep}; pl_=[]
for k,(a,b) in enumerate(zip(CUT,CUT[1:])):
    m=2*(b-a)-1; tt=list(a/30+np.arange(m)/60); fin=b<N
    f=lambda y: (np.concatenate([y,y[-1:]]) if fin else y).round(5).tolist()
    for n in keep: rotl[n]+=f(douceur(Ql[a:b,ix[n]],FC[k],True))
    pl_+=f(douceur(pel[a:b],FC[k],False)); t+=tt+([b/30-.001] if fin else [])
if 'boucle' in C:
    m=2*(garde-1)+1; t=t[:m]; pl_=pl_[:m]; rotl={n:v[:m] for n,v in rotl.items()}
json.dump(dict(t=t,rot=rotl,pelvis=pl_),open(D+'clip.json','w'))
# les doigts tels que le repos du fichier les attend ; controle de la vitesse
d=np.degrees(2*np.arccos(np.clip(np.abs((Ql[1:]*Ql[:-1]).sum(-1)),0,1)));
for c in CUT[1:-1]: d[c-1]=0
for n in ['hand_l','hand_r','lowerarm_l','upperarm_l','foot_l','foot_r','calf_l','thigh_l','head','pelvis']: print(n,'deg/image max',d[:,ix[n]].max().round(1),'a',d[:,ix[n]].argmax()/30)
print('camera',F['cam'].mean(0) if F['cam'].ndim>1 else F['cam'],'f',F['f'],'plans',np.round(pl,3).tolist())
