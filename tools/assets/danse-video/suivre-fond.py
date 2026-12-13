# Video tournee a la main : le mouvement du fond lointain (haut de l'image, hors de la danseuse), image par image, depuis la
# premiere — une similitude 3x3 par image dans fond.npy. ajuster-main-levee.py en tire la rotation de la camera.
#   suivre-fond.py <video.mp4> <fond.npy>
import cv2,sys,numpy as np,mediapipe as mp
c=cv2.VideoCapture(sys.argv[1]); seg=mp.solutions.selfie_segmentation.SelfieSegmentation(model_selection=0); p=None; H=np.eye(3); out=[H]; pts=[]
K=dict(winSize=(31,31),maxLevel=4)
while True:
    ok,f=c.read()
    if not ok: break
    g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); m=(seg.process(cv2.cvtColor(f,cv2.COLOR_BGR2RGB)).segmentation_mask<.1).astype(np.uint8)*255
    m=cv2.erode(m,np.ones((25,25))); m[int(.335*len(m)):]=0
    if p is not None:
        q=cv2.goodFeaturesToTrack(p,200,.02,8,mask=pm); r,s,_=cv2.calcOpticalFlowPyrLK(p,g,q,None,**K); b,_,_=cv2.calcOpticalFlowPyrLK(g,p,r,None,**K)
        bon=(s[:,0]==1)&(np.linalg.norm(b-q,axis=2)[:,0]<.7); M,i=cv2.estimateAffinePartial2D(q[bon],r[bon],ransacReprojThreshold=1.5)
        H=np.vstack([M,[0,0,1]])@H; out.append(H); pts.append(int(i.sum()))
    p,pm=g,m
np.save(sys.argv[2],np.array(out)); print(len(out),'images, points suivis au moins',min(pts))
