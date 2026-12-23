import * as T from 'three';
import { type finitions } from './finitions-quartiers';
import { secteur, PLATEAUX, RECUL_GRILLE } from './secteurs';
import type { P2 } from './plan-ville';

export type BlocVille = (g:T.Group,x:number,y:number,z:number,w:number,h:number,p:number,c:string)=>void;
export type Devanture = {
  x:number; z:number; angle:number; largeur:number; hauteur:number; porte:boolean; commerce:boolean;
  zone:NonNullable<ReturnType<typeof secteur>>;
};
type Poses=[number,number,number,number][];
const craie='#fff8e4',acier='#22374a';

// Un pan de rue partage les lots de son îlot. Le mobilier reste au ras
// des murs, les avancées des loggias au-dessus des circulations.
export function devanture(q:Devanture, bloc:BlocVille, face:ReturnType<typeof finitions>['face'],massifs:Poses){
  const {x,z,angle,largeur:w,hauteur:h,zone,porte,commerce}=q;
  const g=new T.Group();g.rotation.y=angle;g.position.set(x,0,z);
  const {style,accent}=zone, bois=style==='bois', galerie=style==='galerie';
  const etages=Math.max(1,Math.round(h/3.05)), pas=h/etages;
  const n=Math.max(1,Math.min(12,Math.floor(w/(commerce?4:3.3))));
  const unite=w/n;
  const graine=Math.abs(Math.floor(x+z*13));
  bloc(g,0,.17,.04,w,.36,.09,'#868582');
  bloc(g,0,h-.065,.12,w+.05,.16,.37,bois?'#4b403c':acier);
  if(bois){
    for(let i=0;i<Math.min(16,Math.floor(h/.185));i++)
      bloc(g,0,.26+i*.185,.08,w,.173,.09,['#a97148','#995e3c','#ab734a'][i%3]);
  }
  if(commerce || galerie){
    bloc(g,0,Math.min(2.94,pas-.1),.37,w,.21,.87,accent);
    for(let i=0;i<n;i++)bloc(g,(i+.5)*unite-w/2,Math.min(2.81,pas-.24),.83,unite-.14,.13,.06,i%2?craie:'#efb857');
  }
  for(let col=0;col<n;col++){
    const u=(col+.5)*unite-w*.5;
    const central=porte && n%2===1 && Math.abs(u)<.01;
    for(let k=0;k<etages;k++){
      if(k===0 && central)continue;
      const sol=k*pas, boutique=commerce&&k===0;
      const largeur=Math.min(unite*(boutique?.88:.54),boutique?4:2.05,porte&&k===0?Math.max(.85,2*Math.abs(u)-2.9):Infinity);
      const hauteur=Math.min(pas*(boutique?.78:.49),boutique?2.45:1.55);
      const y=sol+pas*(boutique?.47:.54);
      bloc(g,u,y,.14,largeur+.21,hauteur+.22,.15,boutique?acier:craie);
      face(g,u,y,.219,largeur,hauteur,boutique?3:(col+k+graine)%3);
      bloc(g,u,y,.243,.058,hauteur,.062,boutique?acier:craie);
      if(boutique)continue;
      bloc(g,u,y-hauteur/2-.095,.195,largeur+.31,.12,.43,'#d7cdbb');
      const loggia=k>0 && (bois || style==='balcon'||style==='rives'||galerie) && (col+graine)%2===0;
      if(loggia){
        const l=Math.min(3.35,unite-.14);
        bloc(g,u,sol+.08,.63,l,.17,1.31,craie);
        bloc(g,u,sol+1.11,1.22,l,.075,.09,acier);
        bloc(g,u,sol+.6,1.2,l,.79,.07,bois?'#8f634e':accent);
        for(const s of [-1,1]) {
          bloc(g,u+s*l*.48,sol+.62,1.19,.075,1,.075,acier);
          bloc(g,u+s*l*.48,sol+1.11,.63,.074,.074,1.23,acier);
        }
        if((graine+k)%3===0){
          bloc(g,u+.24,sol+1.06,1.34,1.22,.22,.33,'#9b5538');
          for(let j=0;j<5;j++)bloc(g,u-.24+j*.24,sol+1.23,1.34,.25,.22,.28,j%2?'#34633b':'#819a43');
        }
      } else if(!bois && !galerie && unite>3) {
        const s=(graine+col)%2?-1:1;
        bloc(g,u+s*(largeur*.5+.32),y,.149,.38,hauteur+.2,.09,accent);
      }
    }
  }
  if(porte && n%2===0 && etages>1)bloc(g,0,(h+pas)/2,.095,1.3,h-pas,.13,accent);
  if(!commerce&&w>5.5){
    const count=style==='haies'?Math.floor((w-3)/.72):2;
    for(let i=0;i<count;i++){
      const u=(i%2?1:-1)*(w/2-.51-Math.floor(i/2)*.72);
      if(Math.abs(u)<1.65)continue;
      const pt=g.localToWorld(new T.Vector3(u,0,.41));
      massifs.push([pt.x,pt.z,i*1.41,style==='haies'?1.42:.78]);
    }
  }
}

// Les toitures à deux versants suivent le grand axe de chaque empreinte.
// Les pignons restent dans la même enveloppe que le masque de collision.
type Triangles={tri(a:number[],b:number[],c:number[],n:number[],u:number[],v:number[],w:number[],t:T.Color):void};
export function toitAPans(p:P2[],h:number,mur:T.Color,toit:T.Color,crepi:Triangles,ardoise:Triangles){
  let k=0,largeur=Infinity;
  for(let i=0;i<4;i++){
    const a=p[i],b=p[(i+1)%4],l=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(l<largeur){k=i;largeur=l}
  }
  const coins=Array.from({length:4},(_,i)=>new T.Vector3(p[(i+k)%4][0],h,p[(i+k)%4][1]));
  const [a,b,c,d]=coins;
  const montee=Math.min(2.95,largeur*.32);
  const e=a.clone().lerp(b,.5).setY(h+montee),f=c.clone().lerp(d,.5).setY(h+montee);
  const sens=new T.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(b)).y;
  const face=(u:T.Vector3,v:T.Vector3,w:T.Vector3,vertical=false)=>{
    if(sens<0)[u,v]=[v,u];
    const normal=T.Triangle.getNormal(u,v,w,new T.Vector3());
    const uv=(p:T.Vector3)=>vertical?[p.x+p.z,(p.y-h)/montee]:[p.x*.22,p.z*.22];
    (vertical?crepi:ardoise).tri(u.toArray(),v.toArray(),w.toArray(),normal.toArray(),uv(u),uv(v),uv(w),vertical?mur:toit);
  };
  face(a,b,e,true);face(c,d,f,true);
  face(a,e,f);face(a,f,d);face(e,b,c);face(e,c,f);
}

export function plateaux(monde:T.Group,bloc:BlocVille) {
  for(const p of PLATEAUX){
    const g=new T.Group();g.position.set(p.x,0,p.z);g.rotation.y=p.a;monde.add(g);
    const l=p.l/2,w=p.w/2;
    bloc(g,0,.037,0,p.l+1.8,.06,p.w+.65,p.teinte);
    bloc(g,0,.072,0,.085,.008,p.w,craie);
    const cercle=(x:number,y:number,r:number,m:number,c:string)=>{
      const o=new T.Mesh(new T.RingGeometry(r-m,r,40),new T.MeshStandardMaterial({color:c,side:T.DoubleSide}));
      o.rotation.x=-Math.PI/2;o.position.set(x,y,0);o.receiveShadow=true;g.add(o);
    };
    cercle(0,.082,1.79,.084,craie);
    for(const s of [-1,1]){
      bloc(g,0,.08,s*w,p.l,.01,.09,craie);
      bloc(g,s*l,.08,0,.09,.01,p.w,craie);
      bloc(g,s*(l-2.1),.073,0,4.14,.005,4.12,p.raquette);
      cercle(s*(l-4.2),.083,1.65,.084,craie);
      bloc(g,s*(l-4.2),.082,0,.08,.008,4.2,craie);
      for(const t of [-1,1]){
        bloc(g,s*(l-2.1),.081,t*2.08,4.2,.008,.08,craie);
        bloc(g,l*s,1.08,t*1.52,.11,2.1,.11,craie);
        const portee=w-1.6;
        for(let i=0;i<=Math.ceil(portee/.22);i++)
          bloc(g,(l+RECUL_GRILLE)*s,1.3,t*(1.6+i*portee/Math.ceil(portee/.22)),.054,2.56,.049,acier);
        for(const y of [.2,1.26,2.58])bloc(g,(l+RECUL_GRILLE)*s,y,t*(1.6+portee/2),.09,.076,portee+.1,acier);
      }
      bloc(g,l*s,2.12,0,.11,.11,3.15,craie);
      bloc(g,s*(l+RECUL_GRILLE),1.92,0,.16,3.8,.16,acier);
      bloc(g,s*(l+(RECUL_GRILLE-.76)/2),3.47,0,RECUL_GRILLE+.76,.15,.15,acier);
      bloc(g,s*(l-.76),3.49,0,.1,1.08,1.82,craie);
      bloc(g,s*(l-.83),3.32,0,.06,.5,.75,acier);
      bloc(g,s*(l-.87),3.32,0,.034,.42,.67,craie);
      cercle(s*(l-1.1),3.12,.25,.048,'#ed5c24');
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        bloc(g,s*(l-1.1)+Math.cos(a)*.18,2.955,Math.sin(a)*.18,.014,.32,.014,craie);
      }
    }
  }
}

export type RepereRue={x:number;z:number;a:number;nom:string;famille:string};

// Recto et verso lisibles, un seul atlas, sans nouveau texte dans le HUD.
export function jalonner(monde:T.Group,bloc:BlocVille,reperes:RepereRue[]){
  if(!reperes.length)return;
  const cv=document.createElement('canvas');
  cv.width=1024;cv.height=Math.ceil(reperes.length/4)*96;
  const c=cv.getContext('2d')!,pos:number[]=[],uv:number[]=[];
  c.textAlign='center';c.textBaseline='middle';
  reperes.forEach(({x,z,a,nom,famille},i)=>{
    const g=new T.Group();g.position.set(x,0,z);g.rotation.y=a;
    const accent=famille==='sport'?'#ff9b37':famille==='culture'?'#fc796a':'#63d6ac';
    for(const s of [-1,1]){
      bloc(g,.72*s,.98,0,.068,2.1,.068,acier);
      bloc(g,.72*s,.16,0,.16,.28,.16,'#737982');
    }
    bloc(g,0,1.54,0,1.54,.12,.08,accent);
    bloc(g,0,1.86,0,1.7,.61,.119,acier);
    bloc(g,0,2.19,0,1.78,.06,.19,accent);
    const u=i%4*256,v=(i>>2)*96;
    c.fillStyle=acier;c.fillRect(u,v,256,96);
    c.fillStyle=accent;c.font='bold 14px sans-serif';c.fillText(famille.toUpperCase(),u+128,v+18);
    c.fillStyle=craie;c.font='bold 22px sans-serif';
    const mots=nom.split(' ');
    let j=0;
    for(let k=1;k<mots.length;k++)
      if(Math.abs(mots.slice(0,k).join(' ').length-nom.length/2)<Math.abs(mots.slice(0,j).join(' ').length-nom.length/2))j=k;
    if(nom.length>17&&j){
      c.fillText(mots.slice(0,j).join(' '),u+128,v+45,237);
      c.fillText(mots.slice(j).join(' '),u+128,v+70,237);
    }else c.fillText(nom,u+128,v+56,236);
    for(const s of [-1,1])for(const k of [0,1,3,0,3,2]){
      const b=k%2,h=k>>1;
      const p=g.localToWorld(new T.Vector3((b-.5)*1.69*s,1.86+(h-.5)*.6,s*.061));
      pos.push(p.x,p.y,p.z);uv.push((u+2+252*b)/cv.width,1-(v+94-92*h)/cv.height);
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  monde.add(new T.Mesh(geo,new T.MeshStandardMaterial({map,roughness:.82})));
}
