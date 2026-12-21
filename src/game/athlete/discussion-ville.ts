import type { Terrain } from './navigation';
import type { P2 } from './plan-ville';

type Position = {x:number; z:number};
type Voisin = { pos:Position; retrait?:P2[] };
const distance = (x:number,z:number,p:Position)=>Math.hypot(x-p.x,z-p.z);

// Ajouter quelques points autour de l'athlète si le segment coupe son espace.
// Le dernier point de la promenade reste dans la route d'origine.
export function contourner(pos:Position, but:P2, moi:Position, terrain:Terrain, autreSens=false):P2[]|undefined {
  const x=pos.x-moi.x, z=pos.z-moi.z;
  const dx=but[0]-pos.x, dz=but[1]-pos.z;
  const t=Math.max(0,Math.min(1,-(x*dx+z*dz)/(dx*dx+dz*dz || 1)));
  if(Math.hypot(x+t*dx,z+t*dz)>=1.15 || (!t && distance(...but,moi)>=1.15))return [];
  const debut=Math.atan2(z,x);
  const angle=Math.atan2(but[1]-moi.z,but[0]-moi.x)-debut;
  let delta=Math.atan2(Math.sin(angle),Math.cos(angle));
  if(autreSens)delta-=Math.sign(delta)*Math.PI*2;
  const n=Math.max(1,Math.ceil(Math.abs(delta)/(Math.PI/6)));
  let precedent:P2=[pos.x,pos.z];
  const detour:P2[]=[];
  for(let i=0;i<=n;i++) {
    const a=debut+delta*i/n;
    const point:P2=[moi.x+1.22*Math.cos(a),moi.z+1.22*Math.sin(a)];
    if(!i && Math.hypot(x,z)>=1.22)continue;
    if(!terrain.direct(precedent,point))return;
    detour.push(point);
    precedent=point;
  }
  return detour;
}

// Réserver une seule place à l'arrêt, sans suivre les rotations de caméra.
export function espaceDeDiscussion(personne:Voisin, moi:Position, cap:number, proches:Voisin[], terrain:Terrain, rang:number):P2[]|undefined {
  const {x,z}=personne.pos;
  const dx=x-moi.x, dz=z-moi.z;
  const c=Math.cos(cap),s=Math.sin(cap);
  const autres=proches.filter(p=>p!==personne && distance(x,z,p.pos)<5);
  if(Math.hypot(dx,dz)>=1.35 && !(dx*c+dz*s<0 && Math.abs(dz*c-dx*s)<.68) &&
    autres.every(p=>distance(x,z,p.pos)>.92))return;

  let score=Infinity, trajet:P2[]|undefined;
  const depart:P2=[x,z];
  const surRoute=terrain.voie(x,z);
  for(const rayon of [1.65,2.1,2.55]){
    for(let i=0;i<16;i++){
      const angle=cap+(i+rang%2)*Math.PI/8;
      const u=Math.cos(angle)*rayon, v=Math.sin(angle)*rayon;
      const but:P2=[moi.x+u,moi.z+v];
      const cote=v*c-u*s, devant=u*c+v*s;
      if(Math.abs(cote)<.78)continue;
      if(autres.some(p=>{
        const fin=p.retrait?.[p.retrait.length-1];
        return distance(...but,p.pos)<1.02 || (fin && Math.hypot(but[0]-fin[0],but[1]-fin[1])<1.12);
      }))continue;
      // Sur téléphone, privilégier les bords du champ devant le joueur.
      const cout=Math.hypot(dx-u,dz-v)+1.2*Math.max(0,1.8-devant)+Math.abs(cote)+
        (terrain.voie(...but) && !surRoute?4:0);
      if(cout>=score)continue;
      const coteOccupe=autres.some(p=>{
        const fin=p.retrait?.[p.retrait.length-1];
        return fin && ((fin[1]-moi.z)*c-(fin[0]-moi.x)*s)*cote>0;
      });
      if(coteOccupe && devant>0)continue;
      // Deux personnes arrivées ensemble peuvent devoir passer chacune d'un côté.
      const croise=(dz*c-dx*s)*cote<0 && dx*c+dz*s<0;
      const inverse=croise && (dx*v-dz*u)*cote>0;
      const chemin=contourner(personne.pos,but,moi,terrain,inverse);
      if(!chemin || !terrain.direct(chemin[chemin.length-1]??depart,but))continue;
      // Un autre passant peut déjà être en train de s'écarter du même côté.
      if(chemin.slice(1).some(([a,b])=>autres.some(p=>p.retrait?.some(([j,k])=>Math.hypot(a-j,b-k)<.75))))continue;
      score=cout;
      trajet=[...chemin,but];
    }
  }
  return trajet;
}

/** Prévoir le passage du joueur pendant la marche, avant qu'il ne touche un passant. */
export function laisserPasser(pos:Position, moi:Position, dir:Position, terrain:Terrain, rang:number):P2[]|undefined {
  const x=pos.x-moi.x, z=pos.z-moi.z;
  const devant=x*dir.x+z*dir.z, lateral=z*dir.x-x*dir.z;
  if(devant<0 || Math.abs(lateral)>1.05)return;
  const sens=Math.abs(lateral)<.04 ? (rang%2 ? 1 : -1) : Math.sign(lateral);
  for(const cote of [sens,-sens]){
    if(cote!==sens && (devant<2 || Math.abs(lateral)>.25))break;
    const pas=cote*1.38-lateral;
    const but:P2=[pos.x-dir.z*pas,pos.z+dir.x*pas];
    if(terrain.direct([pos.x,pos.z],but))return [but];
  }
}

export function regardsCroises(moi:Position, cap:number, pos:Position, dir:Position) {
  const x=pos.x-moi.x, z=pos.z-moi.z, d=Math.hypot(x,z);
  return d>=1.15 && d<4 && x*Math.cos(cap)+z*Math.sin(cap)>.77*d && x*dir.x+z*dir.z<-.58*d;
}
