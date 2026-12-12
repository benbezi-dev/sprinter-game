import numpy as np, json
D=__import__('os').environ['DANSE_DOSSIER']+'/'
F=np.load(D+'fit2.npz'); noms=list(F['noms']); par=F['par']; Ql=F['Ql']; tr=F['tr']; N=len(Ql); CUT=[0,113,223,N]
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
FC=[4.2,4.5,4.5]; keep=[n for n in noms if not n.endswith('_end') and n!='headfront']
t=[]; rotl={n:[] for n in keep}; pl_=[]
for k,(a,b) in enumerate(zip(CUT,CUT[1:])):
    m=2*(b-a)-1; tt=list(a/30+np.arange(m)/60); fin=b<N
    f=lambda y: (np.concatenate([y,y[-1:]]) if fin else y).round(5).tolist()
    for n in keep: rotl[n]+=f(douceur(Ql[a:b,ix[n]],FC[k],True))
    pl_+=f(douceur(pel[a:b],FC[k],False)); t+=tt+([b/30-.001] if fin else [])
json.dump(dict(t=t,rot=rotl,pelvis=pl_),open(D+'clip.json','w'))
# les doigts tels que le repos du fichier les attend ; controle de la vitesse
d=np.degrees(2*np.arccos(np.clip(np.abs((Ql[1:]*Ql[:-1]).sum(-1)),0,1)));
for c in CUT[1:-1]: d[c-1]=0
for n in ['hand_l','hand_r','lowerarm_l','upperarm_l','foot_l','foot_r','calf_l','thigh_l','head','pelvis']: print(n,'deg/image max',d[:,ix[n]].max().round(1),'a',d[:,ix[n]].argmax()/30)
print('camera',F['cam'],'f',F['f'],'plans',np.round(pl,3).tolist())
