import { PLATEAUX, tennis, sk, pointLocal } from './secteurs';
import { AGRÈS, COURTS } from './jardin';

// Index des triangles horizontaux déjà dessinés. Un pas consulte uniquement
// sa case de 16 mètres, sans lancer de rayon dans les immeubles ni les arbres.
type Triangle = { x:number; z:number; ux:number; uz:number; vx:number; vz:number; y:number };
const caseDe = (x:number,z:number) => x*1024+z;
// Position et dimensions locales des deux modèles de marche, partagées avec le rendu.
export const PERRON = [0, .065, .79, 3.74, .135, 1.66] as const;
export const SEUIL = [0, .1, .38, 2.4, .15, .78] as const;

export class SolVille {
  marche(x: number, z: number, angle: number, dimensions: typeof PERRON | typeof SEUIL) {
    const [, y, centre, largeur, epaisseur, profondeur] = dimensions;
    const c = Math.cos(angle), s = Math.sin(angle);
    const coin = (i: number, j: number) => {
      const u = i * largeur / 2, v = centre + j * profondeur / 2;
      return [x + c*u + s*v, 0, z - s*u + c*v];
    };
    const a = coin(-1,-1), b = coin(1,-1), d = coin(-1,1), e = coin(1,1);
    this.ajouter([...a,...b,...e,...a,...e,...d], y + epaisseur / 2);
  }

  constructor(){
    // Les mêmes emprises que les sols visibles. Indexées une seule fois.
    const sols:(typeof PLATEAUX[number] | typeof tennis)[]=[...PLATEAUX,tennis,sk];
    for(const q of sols){
      const triangles:number[]=[];
      const coin=(u:number,v:number)=>{const [x,z]=pointLocal(q,u,v);triangles.push(x,0,z)};
      if('l' in q){
        const a=q.l/2+.9,b=q.w/2+.325;
        coin(-a,-b);coin(a,-b);coin(a,b);coin(-a,-b);coin(a,b);coin(-a,b);
      } else if(q===sk){
        for(let i=0;i<18;i++){
          coin(0,0);
          for(const j of [i,i+1])coin(15*Math.sin(j*Math.PI/9),23*Math.cos(j*Math.PI/9));
        }
      } else for(const s of [-1,1]){
        const a=s*8.8-8.5,b=a+17;
        coin(-17,a);coin(17,a);coin(17,b);coin(-17,a);coin(17,b);coin(-17,b);
      }
      this.ajouter(triangles,q===sk?.14:q===tennis?.16:.076);
    }
  }
  private cases = new Map<number,Triangle[]>();
  ajouter(p:number[],y:number) {
    for(let i=0;i<p.length;i+=9) {
      const x=p[i],z=p[i+2],a=p[i+3],b=p[i+5],c=p[i+6],d=p[i+8];
      const det=(a-x)*(d-z)-(b-z)*(c-x);
      if(Math.abs(det)<1e-8)continue;
      const t={x,z,ux:(d-z)/det,uz:(x-c)/det,vx:(z-b)/det,vz:(a-x)/det,y};
      for(let u=Math.floor(Math.min(x,a,c)/16);u<=Math.floor(Math.max(x,a,c)/16);u++)
        for(let v=Math.floor(Math.min(z,b,d)/16);v<=Math.floor(Math.max(z,b,d)/16);v++){
          const cle=caseDe(u,v);
          let liste=this.cases.get(cle);
          if(!liste)this.cases.set(cle,liste=[]);
          liste.push(t);
        }
    }
  }
  hauteur(x:number,z:number) {
    let y=-.05;
    const liste=this.cases.get(caseDe(Math.floor(x/16),Math.floor(z/16)));
    if(liste)for(const t of liste){
      if(t.y<=y)continue;
      const a=x-t.x,b=z-t.z,u=t.ux*a+t.uz*b,v=t.vx*a+t.vz*b;
      if(u>=-1e-6 && v>=-1e-6 && u+v<=1.000001)y=t.y;
    }
    // Le Jardin sportif est construit dans son propre repère.
    if(Math.abs(x+52.6)<72 && Math.abs(z+163.6)<72){
      const a=x+52.6,b=z+163.6,u=(2*a-b)/Math.sqrt(5),v=(a+2*b)/Math.sqrt(5);
      if(Math.abs(u-3.4)<=54.5 && Math.abs(v+20.8)<=3)y=Math.max(y,.15);
      for(const c of COURTS)if(Math.abs(u-c.x)<=(c.travers?9.5:15) && Math.abs(v-c.z)<=(c.travers?16:9.1))y=Math.max(y,.112);
      if(Math.abs(u-AGRÈS[0])<=13.5 && Math.abs(v-AGRÈS[1])<=13.5)y=Math.max(y,.112);
    }
    return y;
  }
}
