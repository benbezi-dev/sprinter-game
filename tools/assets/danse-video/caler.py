# place de la camera du jeu, plan par plan : tete, epaules, hanches, chevilles aux memes endroits de l'ecran que dans la video
import json,numpy as np
from scipy.optimize import least_squares
D=__import__('os').environ['DANSE_DOSSIER']+'/'; R=json.load(open(D+'pose.json')); G=np.array(json.load(open(D+'img/pos.json')))
CUT=[0,113,223,342]; f=1.2868; T=1.75
for k in range(3):
    V=np.array([r['p'] for r in R[CUT[k]:CUT[k+1]]]); g=G[CUT[k]:CUT[k+1]]
    nez=V[:,0,:2]; ep=(V[:,11,:2]+V[:,12,:2])/2; ha=(V[:,23,:2]+V[:,24,:2])/2; ch=(V[:,27,:2]+V[:,28,:2])/2
    vis=[nez,ep,ha]+([ch] if k!=1 else []); w=[1.5,1,1,1]
    gt=[g[:,0]+[0,.06,.10],(g[:,2]+g[:,3])/2,(g[:,4]+g[:,5])/2,(g[:,6]+g[:,7])/2][:len(vis)]
    def pr(p,x):
        d,h,c,pe=x; q=p-[c,h,d]; z=-q[:,2]; return np.stack([.5+f*q[:,0]/z/(9/16),.5-f*(q[:,1]/z-pe)],1)
    def e(x): return np.concatenate([((pr(a,x)-b)*[9/16,1]*ww).ravel() for a,b,ww in zip(gt,vis,w)]+[[ (x[3]-.0138)*3]])
    s=least_squares(e,[zz:=[3.0,1.5,5.3][k],1.2,.1,.0138]); x=s.x
    print('plan',k+1,'dist %.3f haut %.3f x %.3f pente %.4f'%(x[0]/T,x[1]/T,-x[2]/T,x[3]))
    for n,a,b in zip(['nez','epaules','hanches','chevilles'],gt,vis): print('   ',n,'jeu',pr(a,x).mean(0).round(3),'video',b.mean(0).round(3))
