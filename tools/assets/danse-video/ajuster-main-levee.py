# Recale le squelette sur une video tournee A LA MAIN, en un seul plan (Cant sleep) : la camera bouge, sa rotation est
# mesuree sur les lumieres du fond (fond.npy, suivre-fond.py), sa place est cherchee avec le corps ; le pied gauche ne quitte
# jamais le sol, le droit s'y pose quand elle s'accroupit, le genou gauche reste suspendu au ras du sol.
import json, numpy as np, torch, sys, os
from scipy.optimize import least_squares
from scipy.ndimage import median_filter
torch.manual_seed(0); torch.set_num_threads(6)
D=os.environ['DANSE_DOSSIER']+'/'; C=json.load(open(D+'reglages.json'))
M=json.load(open(D+'meshy.json')); R=json.load(open(D+'pose.json'))[:C['n']]; N=len(R); F0=C['f']; asp=9/16
os_=[o for o in M['os'] if o['nom']!='SmartRigArmature' and not o['nom'].startswith('tripo')]; nm={o['nom']:o for o in os_}
def prof(o):
    n=0
    while o['parent'] in nm: o=nm[o['parent']]; n+=1
    return n
os_.sort(key=prof); ids={o['nom']:i for i,o in enumerate(os_)}; J=len(os_); par=[ids.get(o['parent'],-1) for o in os_]
T0=torch.tensor([o['t'] for o in os_]).float(); Qr=torch.tensor([o['r'] for o in os_]).float()
def ech(t,v,x):
    v=np.array(v).reshape(len(t),-1).copy()
    for i in range(1,len(v)):
        if (v[i]*v[i-1]).sum()<0: v[i]*=-1
    o=np.stack([np.interp(x,t,v[:,c]) for c in range(v.shape[1])],1); return o/np.linalg.norm(o,axis=1,keepdims=True)
cl=M['clips'][C['clip']]; Q0=torch.tensor(np.stack([ech(a['t'],a['v'],np.arange(N)/30) if (a:=cl.get(o['nom']+'|rotation')) else np.tile(o['r'],(N,1)) for o in os_],1)).float()
def qmul(a,b):
    ax,ay,az,aw=a.unbind(-1); bx,by,bz,bw=b.unbind(-1)
    return torch.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
def qrot(q,v):
    q,v=torch.broadcast_tensors(q,torch.cat([v,v[...,:1]],-1)); v=v[...,:3]; u=q[...,:3]; t=2*torch.cross(u,v.expand_as(u),dim=-1); return v+q[...,3:]*t+torch.cross(u,t,dim=-1)
def qexp(w):
    th=torch.sqrt((w*w).sum(-1,keepdim=True)+1e-12); return torch.cat([w*(torch.sin(th/2)/th),torch.cos(th/2)],-1)
conj=lambda q:q*torch.tensor([-1.,-1,-1,1])
def fk(Ql,T,root):
    W=[None]*J;P=[None]*J
    for j in range(J):
        if par[j]<0: W[j]=Ql[:,j]; P[j]=root
        else: W[j]=qmul(W[par[j]],Ql[:,j]); P[j]=P[par[j]]+qrot(W[par[j]],T[j].expand(len(root),3))
    return torch.stack(W,1),torch.stack(P,1)
Wr=fk(Qr[None],T0,torch.zeros(1,3))[0][0]
# les longueurs du corps du jeu
JEU={'spine_01':(0,.093,-.01),'spine_02':(0,.109,-.011),'spine_03':(0,.124,-.013),'neck_01':(0,.14,-.014),'head':(0,.069,.013)}
for c,g in(('l',1),('r',-1)): JEU.update({'clavicle_'+c:(g*.051,.114,-.014),'upperarm_'+c:(g*.102,-.053,0),'thigh_'+c:(g*.089,-.052,0)})
for n,v in JEU.items(): T0[ids[n]]=qrot(conj(Wr[par[ids[n]]])[None],torch.tensor(v).float()[None])[0]
for c in 'lr':
    for n,l in(('lowerarm_',.28),('hand_',.211),('calf_',.386),('foot_',.386),('ball_',.155)): T0[ids[n+c]]*=l/T0[ids[n+c]].norm()
    Q0[:,ids['clavicle_'+c]]=Qr[ids['clavicle_'+c]]
Pr=fk(Qr[None],T0,torch.tensor([[0,.923,0.]]))[1][0]
DO=['index','middle','ring','pinky']; flex={}
for c in 'lr':
    pa=torch.linalg.cross(Pr[ids['index_01_'+c]]-Pr[ids['hand_'+c]],Pr[ids['pinky_01_'+c]]-Pr[ids['hand_'+c]]); pa=pa/pa.norm(); pa=pa if pa[1]<0 else -pa
    for d in DO+['thumb']:
        for k in(1,2,3):
            n=f'{d}_0{k}_{c}'; e=f'{d}_0{k+1}_{c}' if k<3 else n+'_end'; v=Pr[ids[e]]-Pr[ids[n]]; v=v/v.norm()
            a=torch.linalg.cross(v,pa if d!='thumb' else (Pr[ids['ring_01_'+c]]-Pr[ids['thumb_01_'+c]]+.03*pa)); flex[n]=qrot(conj(Wr[ids[n]]),a/a.norm())
doigts=list(flex); FL=torch.tensor([ids[n] for n in doigts]); FA=torch.stack(list(flex.values()))
corps=['pelvis','spine_01','spine_02','spine_03','neck_01','head']+[x+'_'+c for c in'lr' for x in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot')]
CJ=torch.tensor([ids[n] for n in corps])
# --- la video : points 2D, directions 3D (corps et mains), toujours dans le repere de la camera
PTS=[(11,'upperarm_l',1),(12,'upperarm_r',1),(13,'lowerarm_l',1),(14,'lowerarm_r',1),(15,'hand_l',1.5),(16,'hand_r',1.5),(23,'thigh_l',.7),(24,'thigh_r',.7),(25,'calf_l',1),(26,'calf_r',1),(27,'foot_l',.8),(28,'foot_r',.8),(31,'ball_l_end',.4),(32,'ball_r_end',.4)]
HN=lambda c:['hand_'+c]+[f'{d}_0{k}_{c}' if k<4 else f'{d}_03_{c}_end' for d in('thumb',*DO) for k in(1,2,3,4)]
OS3=[(11,13,'upperarm_l','lowerarm_l'),(13,15,'lowerarm_l','hand_l'),(12,14,'upperarm_r','lowerarm_r'),(14,16,'lowerarm_r','hand_r'),(23,25,'thigh_l','calf_l'),(25,27,'calf_l','foot_l'),(24,26,'thigh_r','calf_r'),(26,28,'calf_r','foot_r'),(12,11,'upperarm_r','upperarm_l'),(24,23,'thigh_r','thigh_l')]
MA=[(0,5,1.),(0,9,1.),(0,17,1.),(5,17,1.5)]+[(a,a+1,.25) for f in(1,5,9,13,17) for a in range(f,f+3)]
U=np.zeros((N,J+3,2)); We=np.zeros((N,J+3)); D3=np.zeros((N,10,3)); W3=np.zeros((N,10)); DH=np.zeros((N,2,len(MA),3)); WH=np.zeros((N,2,len(MA)))
for i,r in enumerate(R):
    p=r['p'];w=r['w']
    for a,b,q in PTS: v=p[a][3]; U[i,ids[b]]=p[a][:2]; We[i,ids[b]]=q*(v if v>.3 else 0)*(-.05<p[a][0]<1.05 and p[a][1]<1.0)
    for q,a in enumerate((0,7,8)): U[i,J+q]=p[a][:2]; We[i,J+q]=1.2*p[a][3]
    for k,(a,b,_,_) in enumerate(OS3): v=(np.array(w[b][:3])-w[a][:3])*[1,-1,-1]; D3[i,k]=v/np.linalg.norm(v); W3[i,k]=min(w[a][3],w[b][3])
    for q,(c,cle,po) in enumerate((('l','g',15),('r','d',16))):
        h=r[cle]
        if h is None or np.hypot((h[0][0]-p[po][0])*asp,h[0][1]-p[po][1])>.09: continue
        h=np.array(h)[:,:3]
        for a,n in enumerate(HN(c)): U[i,ids[n]]=h[a,:2]; We[i,ids[n]]=1.5 if a==0 else .8 if a in(5,9,13,17) else .4
        for k,(a,b,z) in enumerate(MA): v=(h[b]-h[a])*[asp,-1,-asp]; DH[i,q,k]=v/(np.linalg.norm(v)+1e-9); WH[i,q,k]=z
md=median_filter(U,size=(7,1,1),mode='nearest'); We*=np.hypot((U-md)[...,0]*asp,(U-md)[...,1])<.035
for j,a,b in C.get('ignorer',[]): We[a:b,J+int(j[1:]) if j[0]=='#' else ids[j]]=0
for c,a,b,main,travers in C.get('mains',[]):      # (la main que MediaPipe ne voit pas : poignet -> majeur, index -> auriculaire)
    for i in range(a,b):
        for k,(x,y,z) in enumerate(MA):
            q='lr'.index(c)
            if (x,y)==(5,17): DH[i,q,k]=np.array(travers,float)/np.linalg.norm(travers); WH[i,q,k]=2*z
            elif main: DH[i,q,k]=np.array(main,float)/np.linalg.norm(main); WH[i,q,k]=0 if (x,y) in((0,5),(0,17)) or x<5 else 1.5*z
            elif (x,y) in((0,5),(0,17)): WH[i,q,k]=0
RG=np.zeros((N,3)); RW=np.zeros(N)                # le regard, dans le repere de la camera (+z : vers l'objectif)
for a,b,v in C.get('regard',[]): RG[a:b]=np.array(v,float)/np.linalg.norm(v); RW[a:b]=1
RG,RW=torch.tensor(RG).float(),torch.tensor(RW).float()
for j,i,x,y,q in C.get('points',[]): U[i,ids[j]]=x/720,y/1280; We[i,ids[j]]=q    # (releves a l'oeil : les chaussures)
U,We,D3,W3,DH,WH=[torch.tensor(x).float() for x in(U,We,D3,W3,DH,WH)]
iA=torch.tensor([[ids[n] for n in HN(c)] for c in 'lr']); ma=torch.tensor([m[0] for m in MA]); mb=torch.tensor([m[1] for m in MA])
# --- la rotation de la camera : celle qui deplace les lumieres du fond comme dans la video
H=np.load(D+'fond.npy')[:N]; gx,gy=np.meshgrid(np.linspace(80,640,5),np.linspace(40,400,4)); G=np.stack([gx.ravel(),gy.ravel()],1)
def Rm(y,t,r):                         # lacet, piqué (vers le bas), roulis
    cy,sy,ct,st,cr,sr=np.cos(y),np.sin(y),np.cos(t),np.sin(t),np.cos(r),np.sin(r)
    return np.array([[cr,-sr,0],[sr,cr,0],[0,0,1]])@np.array([[1,0,0],[0,ct,-st],[0,st,ct]])@np.array([[cy,0,-sy],[0,1,0],[sy,0,cy]])
def im(d): return np.stack([360+1280*F0*d[:,0]/-d[:,2],640-1280*F0*d[:,1]/-d[:,2]],1)
t0=np.arctan((.5-C['horizon'])/F0); ray=np.stack([(G[:,0]-360)/(1280*F0),-(G[:,1]-640)/(1280*F0),-np.ones(len(G))],1)@Rm(0,t0,0); an=[np.array([0,t0,0])]
for i in range(1,N):
    but=(np.c_[G,np.ones(len(G))]@H[i].T)[:,:2]; an.append(least_squares(lambda x:(im(ray@Rm(*x).T)-but).ravel(),an[-1]).x)
an=np.array(an); print('rotation camera (deg) lacet/pique/roulis',np.degrees(an[::22]).round(1).tolist())
RC=torch.tensor(np.stack([Rm(*a) for a in an])).float()
# --- inconnues
dw=torch.zeros(N,len(CJ),3,requires_grad=True); fl=torch.zeros(N,len(doigts),requires_grad=True)
FW=qrot(conj(Wr[ids['head']])[None],torch.tensor([[0.,0,1]]))
PRI=torch.tensor([{'thumb':8.}.get(n.split('_')[0],(14.,20.,12.)[int(n.split('_')[1])-1]) for n in doigts])[None].repeat(N,1)
for c,a,b,k in C.get('doigts',[]): PRI[a:b,[i for i,n in enumerate(doigts) if n.endswith('_'+c)]]*=k      # (main plus ou moins ouverte)
tr=torch.tensor([[0,.86,0.]]).repeat(N,1)
tr[C['accroupi']:,1]=.5; tr.requires_grad_()
cp=torch.zeros(N,3); cp[:,2]=C['recul']; cp[:,1]=1.4; cp[C['accroupi']:,1]=1.; cp.requires_grad_()
tete_l=qrot(conj(Wr[ids['head']])[None],torch.tensor([[0,.055,.125],[.075,.08,.015],[-.075,.08,.015]]))
CT=torch.zeros(N,2,2)                 # appuis : [pied, (cheville, pointe)]
for c,quoi,a,b in C['appuis']: CT[a:b,'lr'.index(c),{'cheville':0,'pointe':1}[quoi]]=1
KN=torch.zeros(N); KN[C['genou'][0]:C['genou'][1]]=1
def pose():
    Ql=Q0.index_copy(1,CJ,qmul(Q0[:,CJ],qexp(dw))); ang=torch.deg2rad((PRI+fl).clamp(-12,105))
    Ql=Ql.index_copy(1,FL,qmul(Qr[FL][None].expand(N,-1,-1),qexp(FA[None]*ang[...,None]))); return (Ql,*fk(Ql,T0,tr))
cam=lambda v:torch.einsum('nij,n...j->n...i',RC,v)
nrm=lambda v:v/(v.norm(dim=-1,keepdim=True)+1e-6)
def perte(det=False):
    Ql,W,P=pose(); t=P[:,ids['head'],None]+qrot(W[:,ids['head'],None].expand(-1,3,-1),tete_l[None].expand(N,-1,-1))
    q=cam(torch.cat([P,t],1)-cp[:,None]); dep=(-q[...,2]).clamp(min=.25); uv=torch.stack([.5+F0*q[...,0]/dep/asp,.5-F0*q[...,1]/dep],-1)
    r=((uv-U)*torch.tensor([asp,1.])*(dep/F0).detach()[...,None]).norm(dim=-1); l2=(We*(torch.sqrt(r*r+.02**2)-.02)).sum()/N
    l3=(W3*(1-(nrm(cam(torch.stack([P[:,ids[b]]-P[:,ids[a]] for *_,a,b in OS3],1)))*D3).sum(-1))).sum()/N
    h=P[:,iA]; lm=(WH*(1-(nrm(cam(h[:,:,mb]-h[:,:,ma]))*DH).sum(-1))).sum()/N
    lp=(dw*dw).sum()/N; lf=((fl/50)**2).sum()/N
    ac=P[2:]-2*P[1:-1]+P[:-2]; je=P[3:]-3*P[2:-1]+3*P[1:-2]-P[:-3]
    lv=((dw[1:]-dw[:-1])**2).sum()/N+.5*(((fl[1:]-fl[:-1])/57)**2).sum()/N
    lc=((cp[2:]-2*cp[1:-1]+cp[:-2])**2).sum()/N*4e3+((cp[1:]-cp[:-1])**2).sum()/N*20
    la=0
    for k,c in enumerate('lr'):
        for z,n in enumerate(('foot_','ball_')): v=(P[1:,ids[n+c]]-P[:-1,ids[n+c]])*30; la=la+(CT[1:,k,z]*CT[:-1,k,z]*torch.sqrt((v*v).sum(-1)+1e-4)).sum()/N
    bp=torch.stack([P[:,ids['ball_l'],1],P[:,ids['ball_r'],1]],1)-.02; ch=torch.stack([P[:,ids['foot_l'],1],P[:,ids['foot_r'],1]],1)-.078; ge=torch.stack([P[:,ids['calf_l'],1],P[:,ids['calf_r'],1]],1)-.055
    sol=sum((torch.relu(-x)**2).sum() for x in(bp,ch,ge))/N*300+(CT[...,1]*bp**2).sum()/N*200+(CT[...,0]*ch**2).sum()/N*200+(KN*torch.relu(ge[:,0]-.05)**2).sum()/N*C['poidsGenou']
    lh=0                               # le poignet reste humain
    for c in 'lr': lh=lh+3*(torch.relu(.3-(nrm(P[:,ids['hand_'+c]]-P[:,ids['lowerarm_'+c]])*nrm(P[:,ids['middle_01_'+c]]-P[:,ids['hand_'+c]])).sum(-1))**2).sum()/N
    lr=(RW*(1-(nrm(cam(qrot(W[:,ids['head'],None],FW[None].expand(N,-1,-1))))[:,0]*RG).sum(-1))).sum()/N
    L=6*lr+12*l2+.6*l3+.7*lm+.3*lp+.25*lf+100*(ac*ac).sum()/N+250*(je*je).sum()/N+1.8*lv+lc+1.2*la+sol+lh
    return (L,dict(l2=float(l2),l3=float(l3),mains=float(lm),regard=float(lr),sol=float(sol),appuis=float(la)),r,uv,Ql,W,P) if det else L
opt=torch.optim.Adam([{'params':[dw],'lr':.02},{'params':[tr,cp],'lr':.01},{'params':[fl],'lr':1.}]); NI=int(sys.argv[1]) if len(sys.argv)>1 else 2500
for it in range(NI):
    if it in(int(NI*.65),int(NI*.88)):
        for g in opt.param_groups: g['lr']*=.3
    opt.zero_grad(); L=perte(); L.backward(); opt.step()
    if it%500==0: print(it,round(float(L),3),flush=True)
with torch.no_grad():
    L,d,r,uv,Ql,W,P=perte(True); print(round(float(L),3),d); w=We>0
    for n in['upperarm_l','lowerarm_l','hand_l','lowerarm_r','hand_r','thigh_l','calf_l','calf_r','foot_r','index_03_l_end','index_03_r_end']:
        k=ids[n]; print(n,'ecart cm',round(100*float(r[w[:,k],k].mean()),1),'max',round(100*float(r[w[:,k],k].max()),1),'image',int((r[:,k]*w[:,k]).argmax()))
    print('camera',cp[::22].numpy().round(2).tolist()); print('bassin',tr[::11,1].numpy().round(2).tolist()); print('genou g',P[::11,ids['calf_l'],1].numpy().round(2).tolist())
    np.savez(D+C.get('sortie','fit2.npz'),Ql=Ql.numpy(),P=P.numpy(),tr=tr.numpy(),uv=uv.numpy(),noms=[o['nom'] for o in os_],U=U.numpy(),We=We.numpy(),f=F0,cam=cp.numpy(),RC=RC.numpy(),par=par)
