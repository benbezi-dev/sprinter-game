import cv2, json, sys, mediapipe as mp, numpy as np
src, out = sys.argv[1], sys.argv[2]
coupes=[float(x) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else []
c=cv2.VideoCapture(src); H=None; res=[]; i=0; k=-1
def lm(l,w=False): return None if l is None else [[round(p.x,4),round(p.y,4),round(p.z,4),round(getattr(p,'visibility',1) or 0,2)] for p in l.landmark]
while True:
    ok,f=c.read()
    if not ok: break
    t=i/30
    kk=sum(t>=x for x in coupes)
    if kk!=k: k=kk; H=mp.solutions.holistic.Holistic(model_complexity=2,smooth_landmarks=True,min_detection_confidence=.3,min_tracking_confidence=.3)
    r=H.process(cv2.cvtColor(f,cv2.COLOR_BGR2RGB))
    res.append(dict(t=t,plan=k,p=lm(r.pose_landmarks),w=lm(r.pose_world_landmarks),g=lm(r.left_hand_landmarks),d=lm(r.right_hand_landmarks))); i+=1
json.dump(res,open(out,'w')); print(i, f.shape if f is not None else '', sum(x['p'] is not None for x in res), sum(x['g'] is not None for x in res), sum(x['d'] is not None for x in res))
