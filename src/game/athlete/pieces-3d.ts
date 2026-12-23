import * as T from 'three';
import { atelier } from '../materiel-3d';
import type { Amenagement } from './interieur';

const tons:Record<Amenagement,number>={
  bassin:0x168abd,vestiaire:0x1aa996,maison:0x37719c,cabinet:0x38afac,
  guichet:0x244878,magasin:0xd43b36,pizzeria:0xb33e38,classe:0x247565,bureaux:0x406d80
};
export function finitionsInterieur(scene:T.Scene,am:Amenagement,L:number,P:number,sol:number){
  const g=new T.Group();g.position.y=sol;scene.add(g);
  const {b,t,o,finir}=atelier(g);
  const accent=tons[am],bois=0xc9894d,encre=0x20324b,creme=0xfff9ea;
  // Joints du sol, frise et encadrements sans modifier le plan de marche.
  const parquet=am==='maison'||am==='classe';
  const joint=parquet?0x997045:am==='magasin'?0x565c63:am==='pizzeria'?0x994832:0x99a3ae;
  const pas=am==='bassin'?.4:.6;
  if(am!=='maison')for(let x=-L+pas;x<L;x+=pas)b(x,.001,0,.012,.002,2*P,joint);
  if(parquet){
    for(let i=0;i<15;i++)for(let j=0;j<3;j++)
      b(-L+.3+i*.6,.002,-P+.4+2.35*j+.47*(i%4),.6,.002,.013,joint);
  }else for(let z=-P+pas;z<P;z+=pas)b(0,.001,z,2*L,.002,.012,joint);
  for(const [y,h] of [[.07,.14],[2.31,.11],[2.44,.035]]){
    b(0,y,-P+.016,L*2,h,.036,accent);
    b(-L+.016,y,0,.036,h,2*P,accent);
  }
  if(am==='maison'){
    for(const i of [-1,0,1])b(-.6+i*.8,1.56,-P+.045,.046,1.18,.047,creme);
    for(const s of [-1,1]){
      for(let j=0;j<5;j++)b(-.6+s*(.73+j*.068),1.46,-P+.097+j%2*.033,.071,1.55,.064,j%2?0xc85542:0xe67854);
      b(-1.6,.019,.9+s*.65,2.24,.006,.052,0xf6b866);
    }
    for(let i=0;i<9;i++)b(1.2+(i-4)*.06,1.55,-P+.04,.03,.044*(i+1),.019,i%2?0x5bcfbc:0xf5bd4a);
  }else{
    for(const i of [-1,0,1])b(-L+.042,1.55,.4+i*.9,.078,1.19,.052,creme);
    b(-L+.065,1,.4,.19,.075,1.97,creme);
    for(let i=0;i<4;i++)b(-L+.074,2.1-.062*i,.4,.12,.033,1.96,accent);
  }
  if(am==='bassin'){
    for(let i=0;i<5;i++){
      const z=-2.24+i*.72;
      b(-.6,.044,z,5.25,.004,.049,0x217cac);
      for(const s of [-1,1]){
        b(-.6+s*2.6,.044,z,.052,.006,.38,0x217cac);
        b(-.6+s*3.1,.145,z,.23,.25,.38,creme);
        b(-.6+s*3.1,.28,z,.29,.043,.4,accent);
      }
      if(i<4)for(let k=0;k<24;k++)t(-3.48+k*.25,.084,z+.36,.079,.231,.079,k<3||k>=21?0xf54633:k%2?creme:accent,Math.PI/2);
    }
    for(let i=0;i<19;i++)b(-4+i*.43,1.51,-P+.03,.29,.29,.04,i%2?accent:0x87d9d5,Math.PI/4);
  }else if(am==='vestiaire'){
    for(let i=0;i<8;i++){
      const x=-2.95+i*.52;
      b(x,1.39,-P+.572,.24,.135,.03,creme);
      for(let j=0;j<4;j++)b(x,1.63+j*.059,-P+.572,.31,.026,.025,encre);
      b(x,.18,-P+.572,.394,.033,.027,i%2?accent:0xffae33);
    }
    for(const s of [-1,1])for(let i=0;i<2;i++)t(2.4+s*(.83+i*.087),1.35,-.3,.46-i*.109,.085,.46,i?accent:0xef4e3e,Math.PI/2);
    for(let i=0;i<3;i++)b(-2.2,.48+i*.043,-2.56,.57,.047,.33,i%2?accent:creme);
  }else if(am==='guichet'){
    for(let i=0;i<4;i++){
      const x=-2.64+1.35*i;
      b(x,1.556,-2.87,.052,.91,.068,encre);
      b(x,.49,-2.685,1.27,.85,.042,accent);
      b(x,1.21,-2.77,.27,.21,.05,encre);
      b(x,1.21,-2.741,.226,.173,.01,0x81d0ed);
      b(x,2.26,-3.211,.42,.056,.031,0xffbc47);
    }
  }else if(am==='pizzeria'){
    for(const x of [-2.8,-1.3]){
      const z=x<-2?.6:1.6;
      for(const s of [-1,1])t(x+s*.241,.8,z,.306,.022,.306,creme);
      t(x,.902,z,.083,.22,.083,accent);
    }
    for(let i=0;i<22;i++)b(-1.9+i*.23,2.16,-P+.23,.23,.24,.48,i%2?creme:accent);
    for(let i=0;i<14;i++)b(-1.48+i*.29,.49,-2.23,.032,.95,.044,bois);
  }else if(am==='cabinet'){
    for(let i=0;i<11;i++)t(-2.6,.21+.18*i,-P+.15,.039,1.19,.039,bois,Math.PI/2);
    for(const s of [-1,1])b(-2.6+s*.59,1.08,-P+.159,.074,2.16,.112,bois);
    for(let i=0;i<3;i++)o(-.47,.875+i*.095,-.6,.51,.127,.34,i%2?accent:creme);
  }else if(am==='bureaux'||am==='classe'){
    if(am==='bureaux')for(const x of [-2.8,-.8])for(const z of [-2.51,-.71]){
        b(x,.801,z+.166,.44,.015,.15,encre);
        t(x+.42,.87,z+.1,.134,.15,.134,accent);
    }
    for(let i=0;i<2;i++){
      b(2.65,1.37+i*.53,-P+.13,2.36,.063,.272,bois);
      for(let j=0;j<13;j++){
        const h=.245+((j*7+i)%4)*.033;
        b(1.7+j*.14,1.399+i*.53+h/2,-P+.13,.118,h,.207,[accent,encre,creme,0xe68849][(i+j)%4]);
      }
    }
  }else if(am==='magasin'){
    for(let i=0;i<11;i++)b(1.7+i*.177,.481,.084,.093,.88,.05,i%2?accent:encre);
    for(let i=0;i<4;i++)b(2.96+i*.197,1.6,-P+.033,.114,.77,.045,accent,-.36);
  }
  return finir();
}
