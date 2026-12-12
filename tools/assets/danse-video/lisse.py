# DOUCEUR FINALE : lissage de Whittaker d'ordre 3 (il garde les gestes jusqu'a ~4 Hz, efface le tremblement au-dela), plan par
# plan, puis reechantillonnage a 60 images/s en spline (a 30, l'interpolation droite du jeu cassait la vitesse a chaque cle)
import numpy as np
from scipy.interpolate import CubicSpline
def whittaker(y,fc,fps=30):
    n=len(y); D=np.diff(np.eye(n),3,axis=0); lam=1/(2*np.sin(np.pi*fc/fps))**6
    return np.linalg.solve(np.eye(n)+lam*D.T@D,y)
def plan(y,fc,quat):
    n=len(y); y=y.reshape(n,-1).copy()
    if quat:
        for i in range(1,n):
            if (y[i]*y[i-1]).sum()<0: y[i]*=-1
    z=whittaker(y,fc); z=CubicSpline(np.arange(n)/30,z)(np.arange(2*n-1)/60)
    return z/np.linalg.norm(z,axis=1,keepdims=True) if quat else z
