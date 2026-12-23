import * as T from 'three';
import type { Lieu3D } from './athlete/seance-3d';

// Le même matériel suit le repère du lieu. Un appel de dessin par forme,
// sans textures ni éclairage supplémentaire sur les petits téléphones.
export function atelier(parent:T.Object3D) {
  const lots=new Map<T.BufferGeometry, [T.Matrix4,number][]>();
  const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,12);
  const boule=new T.SphereGeometry(.5,12,8),cone=new T.CylinderGeometry(.09,.5,1,10);
  const piece=(forme:T.BufferGeometry)=>(x:number,y:number,z:number,w:number,h:number,d:number,c:number,rz=0,ry=0)=>{
    if(!lots.has(forme))lots.set(forme,[]);
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,ry,rz,'YXZ'));
    m.scale(new T.Vector3(w,h,d));m.setPosition(x,y,z);
    lots.get(forme)!.push([m,c]);
  };
  const b=piece(cube),t=piece(tube),o=piece(boule),p=piece(cone);
  function finir(){
    const mat=new T.MeshStandardMaterial({roughness:.72});
    const objets:T.InstancedMesh[]=[];
    for(const [geo,pieces] of lots){
      const m=new T.InstancedMesh(geo,mat,pieces.length);
      pieces.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,new T.Color(c))});
      m.receiveShadow=true;m.castShadow=true;
      parent.add(m);objets.push(m);
    }
    return {dispose(){
      for(const m of objets){m.removeFromParent();m.dispose()}
      for(const g of lots.keys())g.dispose();
      mat.dispose();
    }};
  }
  return {b,t,o,p,finir};
}

const encre=0x203150,menthe=0x19ad9a,corail=0xf05242,or=0xffbb39,blanc=0xfff9df,bois=0xb97844;
export function materiel(parent:T.Object3D,lieu:Lieu3D|'course',rayon=0) {
  const {b,t,o,p,finir}=atelier(parent);
  function sac(x:number,y:number,z:number,c=menthe){
    b(x,y+.13,z,.55,.24,.31,encre);
    o(x,y+.205,z,.57,.27,.325,c);
    for(const s of [-1,1]){
      b(x+s*.146,y+.186,z,.047,.29,.327,encre);
      t(x+s*.071,y+.377,z,.027,.161,.027,encre,s*1.07);
    }
    b(x,y+.147,z+.157,.17,.037,.009,blanc);
    t(x+.47,y+.123,z,.083,.246,.083,blanc);
    t(x+.47,y+.15,z,.085,.097,.085,c);
    t(x+.47,y+.265,z,.051,.041,.051,encre);
  }
  function banc(x:number,z:number){
    for(const s of [-1,1]){
      b(x+s*.78,.225,z,.09,.45,.46,encre);
      b(x+s*.78,.626,z-.22,.07,.63,.08,encre);
    }
    for(let i=0;i<3;i++) {
      b(x,.46,z-.17+i*.17,2.1,.059,.157,bois);
      b(x,.652+i*.11,z-.161,2.1,.098,.049,bois);
    }
    sac(x-.36,.49,z+.04,corail);
  }
  function plot(x:number,z:number){
    b(x,.022,z,.302,.044,.302,encre);
    p(x,.229,z,.245,.37,.245,0xff621c);
    p(x,.258,z,.149,.061,.149,blanc);
  }
  if(lieu==='piste'||lieu==='course'){
    const z=lieu==='course'?2.9:-6.94;
    const fin=lieu==='course'?96:318;
    for(let x=lieu==='course'?24:-5;x<fin;x+=40){
      banc(x,z);
      for(let i=0;i<4;i++)plot(x+3+i*.72,z+.42);
      // Haies rangées hors du bord de piste.
      for(let j=0;j<4;j++){
        const u=x+9+j*.42;
        for(const s of [-1,1]){
          b(u,.435,z+s*.55,.047,.87,.047,menthe);
          b(u-.21,.036,z+s*.55,.51,.072,.062,blanc);
        }
        b(u,.9,z,.058,.081,1.19,blanc);
        for(let i=-1;i<=1;i++)b(u,.9,z+i*.4,.06,.082,.182,encre);
      }
    }
  }else if(lieu==='virage'){
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24,r=rayon-7.5;
      const x=Math.sin(a)*r,z=Math.cos(a)*r;
      b(x,.345,z,4.28,.69,.11,encre,0,a);
      b(x,.675,z,4.29,.043,.125,i%3?menthe:or,0,a);
      for(let k=0;k<3;k++){
        const u=k*.31-.33;
        b(x+u*Math.cos(a)+.071*Math.sin(a),.34,z-u*Math.sin(a)+.071*Math.cos(a),.14,.44,.03,blanc,-.39,a);
      }
      if(i%4===0)plot(x*1.026,z*1.026);
    }
  }else if(lieu==='cote'){
    for(let j=0;j<12;j++){
      const x=j*8-4,z=-3.21-.34*Math.sin(j);
      for(let i=0;i<4;i++){
        const u=x+i*1.39;
        t(u,.48,z,.137,1.02,.137,0x76513a);
        t(u,.94,z,.141,.083,.141,j%3?blanc:or);
        if(i<3)for(const y of [.36,.76])t(u+.695,y,z,.086,1.39,.086,bois,Math.PI/2);
      }
      for(let i=0;i<8;i++){
        const u=x+5+i*.31;
        o(u,.086,z+.22*Math.sin(i),.43,.22+.18*Math.cos(i),.42,i%2?0x827965:0x575946);
      }
    }
  }else if(lieu==='parc'){
    for(let x=-4;x<510;x+=39){
      banc(x,-3.18);
      for(const s of [-1,1]){
        t(x+15+s*1.54,1.18,-3,.145,2.36,.145,encre);
        t(x+15+s*1.54,2.28,-3,.157,.18,.157,or);
      }
      t(x+15,2.17,-3,.067,3.15,.067,menthe,Math.PI/2);
      for(let j=0;j<3;j++){
        const u=x+23+j*1.24;
        t(u,.35,-2.62,.29,.7,.29,bois);t(u,.7,-2.62,.302,.04,.302,or);
      }
    }
  }else if(lieu==='salle'){
    b(0,3.18,-3.96,14,.74,.056,encre);
    for(let i=0;i<18;i++)b(-6.43+i*.735,3.17,-3.91,.37,.705,.07,i%5?menthe:or,-.39);
    for(const s of [-1,1])b(s*1.22,.043,0,.045,.009,2.41,or);
    for(let i=0;i<7;i++){
      const x=-6.47+i*.34;
      b(x,1.18,-3.825,.272,2.31,.298,i%2?encre:0x324764);
      for(let j=0;j<4;j++)b(x,1.94+j*.059,-3.67,.17,.021,.018,0xaec4ce);
      b(x,1.35,-3.655,.147,.089,.045,i%2?menthe:or);
    }
    for(let j=0;j<2;j++){
      const y=.38+j*.43;
      b(-2.87,y,-3.14,2.16,.071,.48,encre);
      for(let i=0;i<5;i++){
        const x=-3.71+i*.424;
        const c=[menthe,or,corail,encre,0x4d83df][i];
        o(x,y+.162,-3.12,.28,.266,.28,c);
        t(x,y+.34,-3.12,.036,.172,.036,encre,Math.PI/2);
        for(const s of [-1,1])t(x+s*.085,y+.28,-3.12,.033,.15,.033,encre);
      }
    }
    for(const s of [-1,1])b(-2.87+s,.41,-3.17,.064,.82,.39,encre);
    sac(-1.27,0,-2.91);
  }else{
    // Étagère de l'athlète et médailles sur leurs rubans.
    b(.826,.675,-2.31,1.45,.058,.51,bois);
    for(const s of [-1,1])b(.826+s*.65,.323,-2.29,.072,.646,.44,encre);
    sac(.68,.704,-2.31);
    b(.54,1.95,-2.536,.862,.065,.09,encre);
    for(let i=0;i<3;i++){
      const u=.274+i*.256;
      for(const s of [-1,1])b(u+s*.042,1.785,-2.48,.036,.35,.028,[corail,menthe,encre][i],s*-.24);
      o(u,1.572,-2.457,.162,.162,.044,[0xcd8148,or,0xe3e6ee][i]);
    }
    b(-3.64,.658,-1.59,.523,.187,1.19,blanc);
    b(-2.57,.571,-1.6,.68,.038,1.55,menthe);
    for(let i=0;i<4;i++)b(-2.75+i*.126,.595,-1.6,.019,.016,1.55,blanc);
  }
  return finir();
}
