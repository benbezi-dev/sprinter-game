# La camera qui glisse (video tournee a la main, un seul plan) : des cles toutes les `pas` secondes, tenues lisses, pour que
# la tete, les epaules, les hanches, les mains et les genoux restent aux memes endroits de l'ecran que dans la video.
# Sort les cles de plans-danse.ts : [t, dist, haut, x, pente], en tailles du danseur ; la derniere cle tient (la boucle).
import json,os,numpy as np
from scipy.optimize import least_squares
from scipy.interpolate import CubicSpline
D=os.environ['DANSE_DOSSIER']+'/'; F=np.load(D+'fit2.npz'); n=list(F['noms']); N=len(F['P']); f=float(F['f']); T=1.75; m=F['tr'].mean(0)
C=json.load(open(D+'reglages.json')); J=[n.index(x) for x in('head','upperarm_l','upperarm_r','thigh_l','thigh_r','hand_l','hand_r','calf_l','calf_r')]; w=np.array([3,1.5,1.5,1.5,1.5,1,1,.5,.5])
P=F['P'][:,J]-[m[0],0,m[2]]; V=F['uv'][:,J]; tk=np.linspace(0,(N-1)/30,round((N-1)/30/C.get('pasCamera',.37))+1); t=np.arange(N)/30
def par(x): return CubicSpline(tk,x.reshape(-1,4),bc_type='clamped')(t)
def proj(x): q=par(x); z=q[:,None,0]-P[...,2]; return np.stack([.5+f*(P[...,0]-q[:,None,2])/z/(9/16),.5-f*((P[...,1]-q[:,None,1])/z-q[:,None,3])],-1)
def e(x): k=x.reshape(-1,4); return np.concatenate([((proj(x)-V)*[9/16,1]*w[None,:,None]).ravel(),(np.diff(k,2,axis=0)*[.25,.25,.25,.5]).ravel()*C.get('lisseCamera',1.5)])
s=least_squares(e,np.tile([1.6,1.35,0,-.2],(len(tk),1)).ravel()); k=s.x.reshape(-1,4); d=proj(s.x)-V
for i,x in enumerate(J): print(n[x],'ecart moyen %% ecran',(np.abs(d[:,i]).mean(0)*100).round(1),'max',(np.abs(d[:,i]).max(0)*100).round(1))
print('champ',round(2*np.degrees(np.arctan(.5/f)),2)); print(',\n'.join('      [%.3f, %.3f, %.3f, %.3f, %.4f]'%(a,b[0]/T,b[1]/T,-b[2]/T+0.,b[3]) for a,b in zip(tk,k)))
