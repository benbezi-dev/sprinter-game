# Recale le squelette Meshy sur les articulations mesurees dans la video (une seule camera fixe, trois distances).
import json, numpy as np, torch, sys
torch.manual_seed(0); torch.set_num_threads(6)
D=__import__('os').environ['DANSE_DOSSIER']+'/'
M=json.load(open(D+'meshy.json')); R=json.load(open(D+'pose.json'))
CUT=[0,113,223,343]; N=343; plan=np.searchsorted(CUT,np.arange(N),side='right')-1
os_=[o for o in M['os'] if o['nom'] not in('SmartRigArmature',) and not o['nom'].startswith('tripo')]
nm={o['nom']:o for o in os_}
def prof(o): 
    n=0
    while o['parent'] in nm: o=nm[o['parent']]; n+=1
    return n
os_.sort(key=prof); ids={o['nom']:i for i,o in enumerate(os_)}; J=len(os_)
par=[ids.get(o['parent'],-1) for o in os_]
T0=torch.tensor([o['t'] for o in os_]).float()
def slerp_s(t,v,x):
    t=np.array(t); v=np.array(v).reshape(len(t),-1).copy()
    for i in range(1,len(v)):
        if (v[i]*v[i-1]).sum()<0: v[i]*=-1
    o=np.stack([np.interp(x,t,v[:,c]) for c in range(v.shape[1])],1); return o/np.linalg.norm(o,axis=1,keepdims=True)
Q0=np.zeros((N,J,4)); 
for k,c in enumerate(['Hit_ts_plan_1','Hit_ts_plan_2','Hit_ts']):
    x=np.arange(CUT[k+1]-CUT[k])/30
    for j,o in enumerate(os_):
        a=M['clips'][c].get(o['nom']+'|rotation'); Q0[CUT[k]:CUT[k+1],j]=slerp_s(a['t'],a['v'],x) if a else np.array(o['r'])
Qr=torch.tensor([o['r'] for o in os_]).float(); Q0=torch.tensor(Q0).float()
def qmul(a,b):
    ax,ay,az,aw=a.unbind(-1); bx,by,bz,bw=b.unbind(-1)
    return torch.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
def qrot(q,v):
    q,v=torch.broadcast_tensors(q,torch.cat([v,v[...,:1]],-1)); v=v[...,:3]
    u=q[...,:3]; t=2*torch.cross(u,v.expand_as(u),dim=-1); return v+q[...,3:]*t+torch.cross(u,t,dim=-1)
def qexp(w):
    th=torch.sqrt((w*w).sum(-1,keepdim=True)+1e-12); return torch.cat([w*(torch.sin(th/2)/th),torch.cos(th/2)],-1)
def fk(Ql,T,root):
    W=[None]*J;P=[None]*J
    for j in range(J):
        if par[j]<0: W[j]=Ql[:,j]; P[j]=root
        else: W[j]=qmul(W[par[j]],Ql[:,j]); P[j]=P[par[j]]+qrot(W[par[j]],T[j].expand(len(root),3))
    return torch.stack(W,1),torch.stack(P,1)
# repos
Wr,Pr=fk(Qr[None],T0,torch.tensor(nm['pelvis']['t']).float()[None]); Wr=Wr[0];Pr=Pr[0]
conj=lambda q:q*torch.tensor([-1.,-1,-1,1])
# axes de flexion des doigts (repere local de chaque phalange)
DO=['index','middle','ring','pinky']; flex={}
for c in 'lr':
    pa=torch.linalg.cross(Pr[ids['index_01_'+c]]-Pr[ids['hand_'+c]],Pr[ids['pinky_01_'+c]]-Pr[ids['hand_'+c]])
    pa=pa/pa.norm(); pa=pa if pa[1]<0 else -pa          # la paume regarde le sol au repos
    for d in DO+['thumb']:
        for k in (1,2,3):
            n=f'{d}_0{k}_{c}'; e=f'{d}_0{k+1}_{c}' if k<3 else n+'_end'
            v=Pr[ids[e]]-Pr[ids[n]]; v=v/v.norm()
            cible=pa if d!='thumb' else (Pr[ids['ring_01_'+c]]-Pr[ids['thumb_01_'+c]]+0.03*pa)
            a=torch.linalg.cross(v,cible); a=a/a.norm(); flex[n]=qrot(conj(Wr[ids[n]]),a)
doigts=list(flex); fj=[ids[n] for n in doigts]; FA=torch.stack([flex[n] for n in doigts])
corps=['pelvis','spine_01','spine_02','spine_03','neck_01','head']+[x+'_'+c for c in'lr' for x in('clavicle','upperarm','lowerarm','hand','thigh','calf','foot')]
cj=[ids[n] for n in corps]
# --- mesures 2D
G=lambda i:ids[i]
PTS=[(11,'upperarm_l',1),(12,'upperarm_r',1),(13,'lowerarm_l',1),(14,'lowerarm_r',1),(15,'hand_l',1.5),(16,'hand_r',1.5),(23,'thigh_l',.7),(24,'thigh_r',.7),(25,'calf_l',.8),(26,'calf_r',.8),(27,'foot_l',1),(28,'foot_r',1),(31,'ball_l_end',.6),(32,'ball_r_end',.6)]
U=torch.zeros(N,J+3,2); We=torch.zeros(N,J+3)
# tete : nez, oreilles (points fixes dans l'os de la tete)
for i,r in enumerate(R[:N]):
    p=r['p']
    for a,b,w in PTS:
        v=p[a][3]; U[i,G(b)]=torch.tensor(p[a][:2]); We[i,G(b)]=w*(v if v>.3 else 0)*(1 if -.05<p[a][0]<1.05 and p[a][1]<1.04 else 0)
    for q,a in enumerate((0,7,8)): U[i,J+q]=torch.tensor(p[a][:2]); We[i,J+q]=1.2*p[a][3]
    for cote,cle,po in(('l','g',15),('r','d',16)):
        h=r[cle]
        if h is None: continue
        ec=np.hypot(h[0][0]-p[po][0],(h[0][1]-p[po][1])*16/9)
        if ec>.16: continue
        noms=['hand_']+[f'{d}_0{k}_' if k<4 else f'{d}_03_#_end' for d in('thumb','index','middle','ring','pinky') for k in(1,2,3,4)]
        for a,n in enumerate(noms):
            n=n.replace('#',cote) if '#' in n else n+cote
            U[i,ids[n]]=torch.tensor(h[a][:2]); We[i,ids[n]]=1.5 if a==0 else .8 if a in(5,9,13,17) else .5
haut=torch.tensor([[0,.05,.135],[.075,.06,.02],[-.075,.06,.02]])          # nez, oreilles gauche et droite, dans le monde au repos
tete_l=qrot(conj(Wr[ids['head']])[None],haut)
# directions 3D de MediaPipe (repere : x droite image, y bas, z s'eloigne) -> (x,-y,-z)
OS3=[(11,13,'upperarm_l','lowerarm_l'),(13,15,'lowerarm_l','hand_l'),(12,14,'upperarm_r','lowerarm_r'),(14,16,'lowerarm_r','hand_r'),(23,25,'thigh_l','calf_l'),(25,27,'calf_l','foot_l'),(24,26,'thigh_r','calf_r'),(26,28,'calf_r','foot_r'),(12,11,'upperarm_r','upperarm_l'),(24,23,'thigh_r','thigh_l')]
D3=torch.zeros(N,len(OS3),3); W3=torch.zeros(N,len(OS3))
for i,r in enumerate(R[:N]):
    w=r['w']
    for k,(a,b,_,_) in enumerate(OS3):
        v=np.array(w[b][:3])-np.array(w[a][:3]); v=v*[1,-1,-1]; D3[i,k]=torch.tensor(v/np.linalg.norm(v)); W3[i,k]=min(w[a][3],w[b][3]) if k<4 or k>7 or plan[i]!=1 else 0
# --- parametres
dw=torch.zeros(N,len(cj),3,requires_grad=True)
PRI=torch.zeros(N,len(doigts))
for a,n in enumerate(doigts):
    d,k,c=n.split('_'); k=int(k)
    b={'index':(35,55,30),'middle':(60,75,40),'ring':(65,80,45),'pinky':(65,75,45),'thumb':(10,20,25)}[d][k-1]     # demi-poing (plans 1 et 2)
    PRI[:,a]=b
    if c=='r': PRI[223:,a]={'thumb':10}.get(d,18)                                       # plan 3 : main droite ouverte
    else:
        PRI[223:,a]={'index':30,'middle':45,'ring':50,'pinky':50,'thumb':15}[d]
PRI0=PRI.clone(); fl=torch.zeros(N,len(doigts),requires_grad=True)
tr=torch.zeros(N,3); 
zz=[2.9,1.45,5.2]
for k in range(3): tr[CUT[k]:CUT[k+1]]=torch.tensor([[-.15,.12,-.15][k]*1.,.76,-zz[k]])
tr.requires_grad_()
lf=torch.tensor(np.log(.72)).float().requires_grad_(); cam=torch.tensor([1.1,0.05,0.]).requires_grad_()   # hauteur, piqué, roulis
grp={'torse':['spine_01','spine_02','spine_03'],'cou':['neck_01','head'],'epaule':['clavicle_l','clavicle_r','upperarm_l','upperarm_r'],'bras':['lowerarm_l','lowerarm_r'],'avant':['hand_l','hand_r'],'hanche':['thigh_l','thigh_r'],'cuisse':['calf_l','calf_r'],'mollet':['foot_l','foot_r'],'main':[n for n in ids if any(n.startswith(d) for d in DO+['thumb'])],'pied':['ball_l','ball_r','ball_l_end','ball_r_end']}
gi=torch.full((J,),len(grp)); 
for g,(k,v) in enumerate(grp.items()):
    for n in v: gi[ids[n]]=g
ls=torch.zeros(len(grp)+1,requires_grad=True)
FL=torch.tensor(fj); CJ=torch.tensor(cj); asp=720/1280
meme=torch.tensor(plan[1:]==plan[:-1]).float(); m2=meme[1:]*meme[:-1]
def pose():
    Ql=Q0.clone(); Ql=Ql.index_copy(1,CJ,qmul(Q0[:,CJ],qexp(dw)))
    ang=torch.deg2rad((PRI+fl).clamp(-12,105)); Ql=Ql.index_copy(1,FL,qmul(Qr[FL][None].expand(N,-1,-1),qexp(FA[None]*ang[...,None])))
    s=torch.cat([torch.exp(ls[:-1]),torch.ones(1)])[gi]; W,P=fk(Ql,T0*s[:,None],tr); return Ql,W,P
def proj(P):
    q=P-torch.stack([torch.zeros(()),cam[0],torch.zeros(())]); c,s=torch.cos(cam[1]),torch.sin(cam[1])
    x=q[...,0]; y=q[...,1]*c-q[...,2]*s; z=q[...,1]*s+q[...,2]*c; dep=(-z).clamp(min=.25)
    cr,sr=torch.cos(cam[2]),torch.sin(cam[2]); x,y=x*cr-y*sr,x*sr+y*cr
    f=torch.exp(lf); return torch.stack([.5+f*x/dep/asp,.5-f*y/dep],-1),dep
def perte(it,det=False):
    Ql,W,P=pose(); t=P[:,ids['head'],None]+qrot(W[:,ids['head'],None].expand(-1,3,-1),tete_l[None].expand(N,-1,-1)*torch.exp(ls[1]))
    A=torch.cat([P,t],1); uv,dep=proj(A); e=(uv-U)*torch.tensor([asp,1.]); 
    ech=dep[:,ids['spine_01']].detach()/torch.exp(lf).detach()                    # erreur en metres sur le corps
    r=(e*ech[:,None,None]).norm(dim=-1); l2=(We*(torch.sqrt(r*r+.02**2)-.02)).sum()/N
    d=torch.stack([P[:,ids[b]]-P[:,ids[a]] for *_,a,b in OS3],1); d=d/d.norm(dim=-1,keepdim=True); l3=(W3*(1-(d*D3).sum(-1))).sum()/N
    lp=(dw*dw).sum()/N; lfi=((fl/57)**2).sum()/N
    ac=(P[2:]-2*P[1:-1]+P[:-2])*m2[:,None,None]; la=(ac*ac).sum()/N
    dd=(dw[1:]-dw[:-1])*meme[:,None,None]; lv=(dd*dd).sum()/N; df=((fl[1:]-fl[:-1])*meme[:,None]/57); lv=lv+.5*(df*df).sum()/N
    py=torch.stack([P[:,ids['ball_l_end'],1]-.024,P[:,ids['ball_r_end'],1]-.024,P[:,ids['foot_l'],1]-.115,P[:,ids['foot_r'],1]-.115],1)
    so=torch.relu(-py); bas=torch.minimum(torch.minimum(py[:,0],py[:,1]),torch.minimum(py[:,2],py[:,3])); ls_=(so*so).sum()/N*300+(bas*bas).sum()/N*20
    le=(ls*ls).sum()*.5+ (lf-np.log(.72))**2*2+(cam[1]**2)*.5+cam[2]**2*5
    L=12*l2+KP3*l3+KP*lp+.25*lfi+400*la*KA+6*lv+ls_+le
    if det: return dict(l2=float(l2),l3=float(l3),prior=float(lp),acc=float(la),sol=float(ls_)),r,uv,P,W,Ql,dep
    return L
KP,KP3,KA=.35,.6,1.
opt=torch.optim.Adam([{'params':[dw],'lr':.02},{'params':[tr],'lr':.02},{'params':[fl],'lr':1.},{'params':[lf,cam,ls],'lr':.008}])
NI=int(sys.argv[1]) if len(sys.argv)>1 else 1500
for it in range(NI):
    if it==int(NI*.7):
        for g in opt.param_groups: g['lr']*=.25
    opt.zero_grad(); L=perte(it); L.backward(); opt.step()
    if it%250==0: print(it,float(L),flush=True)
with torch.no_grad():
    d,r,uv,P,W,Ql,dep=perte(0,True); print(d); print('f',float(torch.exp(lf)),'fov',2*np.degrees(np.arctan(.5/float(torch.exp(lf)))),'cam',cam.tolist(),'ech',{k:round(float(torch.exp(ls[i])),2) for i,k in enumerate(grp)})
    for k in range(3):
        s=slice(CUT[k],CUT[k+1]); print('plan',k+1,'place',tr[s].mean(0).tolist(),tr[s].std(0).tolist()); 
        for n in ['upperarm_l','lowerarm_l','hand_l','lowerarm_r','hand_r','thigh_l','calf_l','foot_l','foot_r','ball_r_end','index_03_l_end']:
            w=We[s,ids[n]]>0; 
            if w.any(): print('   ',n,'ecart cm',round(100*float(r[s,ids[n]][w].mean()),1),'max',round(100*float(r[s,ids[n]][w].max()),1))
    np.savez(D+'fit.npz',Ql=Ql.numpy(),P=P.numpy(),tr=tr.numpy(),uv=uv.numpy(),noms=[o['nom'] for o in os_],U=U.numpy(),We=We.numpy(),dep=dep.numpy(),f=float(torch.exp(lf)),cam=cam.detach().numpy(),par=par,ech=torch.exp(ls).detach().numpy())
