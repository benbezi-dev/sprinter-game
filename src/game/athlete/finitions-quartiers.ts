import * as T from 'three';
import { hasardLocal } from './plan-ville';

// Une seule planche partagée, peinte au chargement. Les reliefs (tableaux,
// appuis et avancées) sont des volumes, les détails fins suivent leur face.
function planche() {
  const toile=document.createElement('canvas');
  toile.width=toile.height=1024;
  const c=toile.getContext('2d')!, rand=hasardLocal(452);
  function rect(x:number,y:number,w:number,h:number,teinte:string|CanvasGradient){
    c.fillStyle=teinte;c.fillRect(x,y,w,h);
  }
  function degrade(...tons:string[]){
    const g=c.createLinearGradient(0,0,0,256);
    tons.forEach((v,i)=>g.addColorStop(i/(tons.length-1),v));
    rect(0,0,256,256,g);
  }
  function caseDe(i:number,dessin:()=>void){
    c.save();c.translate((i%4)*256,Math.floor(i/4)*256);
    c.beginPath();c.rect(0,0,256,256);c.clip();dessin();
    for(let j=0;j<3900;j++)rect(rand()*256,rand()*256,rand()*2,rand()*2,j%2?'#ffffff19':'#16172d15');
    c.restore();
  }
  for(const i of [0,1,2,3])caseDe(i,()=>{
    degrade('#243851','#52748a','#95b8cb','#739792','#203348');
    // Silhouettes de cimes dans le reflet et plis des voilages.
    for(let j=0;j<160;j++){
      const x=rand()*256,y=201+Math.sin(x*.038)*25+rand()*44;
      c.beginPath();c.arc(x,y,rand()*23,0,Math.PI*2);c.fillStyle=j%3?'#1f40495c':'#3e5a545c';c.fill();
    }
    if(i!==3){
      for(const s of [-1,1])for(let x=0;x<34+i*9;x+=5)
        rect(s<0?x:251-x,0,5,256,x%2?'#fff5dc83':'#ffeec05a');
      for(let y=0;y<18+i*19;y+=7){
        rect(0,y,256,6,'#e4dbcd');rect(0,y+6,256,1,'#646573');
      }
    }
    c.save();c.transform(1,0,-.39,1,0,0);
    rect(103,0,27,256,'#ccf3ff26');rect(135,0,9,256,'#d7f0ff24');c.restore();
    rect(0,0,256,11,'#172a3555');rect(0,0,9,256,'#18263367');
    rect(0,241,256,15,'#1525388a');
  });
  for(const i of [4,5,6])caseDe(i,()=>{
    degrade('#777471','#d4cec1','#fffdf3','#f3efe3','#b7b2aa');
    for(let j=0;j<6;j++){
      rect(0,j*42,256,2,'#616065a6');rect(0,j*42+2,256,2,'#ffffffe0');
      if(i===5)for(let k=0;k<4;k++){
        rect(9+k*62,j*42+9,53,25,'#afa89f');
        rect(10+k*62,j*42+11,52,24,'#f3efe4');
      }
    }
    if(i===6)for(let j=0;j<4;j++){
      rect(14+j*60,50,48,25,'#efede5');rect(17+j*60,53,42,19,'#40586a');
      rect(18+j*60,54,39,7,'#92acb2');
    }
    rect(0,0,6,256,'#4d465344');rect(250,0,6,256,'#4d465333');
    rect(0,249,256,7,'#424552');
  });
  caseDe(7,()=>{
    degrade('#526972','#c4d2d7','#9eb4bd','#496477');
    rect(7,5,241,243,'#374953');rect(12,9,232,231,'#83adc7');
    rect(12,142,232,98,'#a8c9dc');rect(12,9,232,10,'#4a7186');
    rect(12,132,232,9,'#49647b');
    c.transform(1,0,-.41,1,0,0);rect(145,10,39,211,'#ffffff51');
  });
  for(const i of [8,9,10])caseDe(i,()=>{
    const couleur=['#733c2a','#33585a','#343e54'][i-8];
    rect(0,0,256,256,couleur);
    for(let x=0;x<256;x+=24){rect(x,0,2,256,'#16191b6f');rect(x+2,0,2,256,'#fffae01a');}
    rect(0,0,256,30,'#1019284a');rect(0,243,256,13,'#465565');
    rect(81,127,99,13,'#221d20');rect(83,126,96,10,'#c7ab7b');
  });
  caseDe(11,()=>{
    degrade('#a79a8a','#c8bcab','#dbccb9','#d5c6b7');
    for(let j=0;j<4;j++){rect(0,j*64,256,2,'#6a646354');rect(0,j*64+2,256,2,'#ffffff4d');}
    rect(4,0,2,256,'#6a646354');rect(248,0,2,256,'#6a646354');
  });
  for(const [i,titre] of ['RUE DU TERPAT','CLOS DU CERF','JARDIN DE LA','GROSSE BORNE'].entries())caseDe(i+12,()=>{
    rect(0,0,256,256,'#0e4767');rect(4,7,248,242,'#faf9e5');rect(7,13,242,230,'#12506b');
    c.textAlign='center';c.fillStyle='#fffbea';
    if(i!==3){c.font='600 35px sans-serif';c.fillText('VAL-DE-REUIL',128,66,125);}
    c.save();c.scale(1,2.4);c.font='bold 34px sans-serif';c.fillText(titre,128,i===3?66:78,218);c.restore();
  });
  const t=new T.CanvasTexture(toile);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}

export function finitions(monde:T.Group){
  const lots=new Map<string,{pos:number[],uv:number[],n:number[],couleurs:number[]}>();
  const eclairage=new T.MeshStandardMaterial({map:planche(),vertexColors:true,roughness:.8});
  const allume=eclairage.clone();
  allume.name='fenetres-quartiers';
  allume.emissive.set('#ffd68b');
  allume.emissiveMap=eclairage.map;
  allume.emissiveIntensity=0;
  const contacts:T.Matrix4[]=[];
  function face(g:T.Group,x:number,y:number,z:number,w:number,h:number,motif:number,sol=false,ton='#ffffff'){
    const cle=Math.floor(g.position.x/80)+','+Math.floor(g.position.z/80)+(motif<2?'*':'');
    if(!lots.has(cle))lots.set(cle,{pos:[],uv:[],n:[],couleurs:[]});
    const {pos,uv,n,couleurs}=lots.get(cle)!;
    const normale=new T.Vector3(0,sol?1:0,sol?0:1).applyQuaternion(g.quaternion);
    const couleur=new T.Color(ton);
    g.updateMatrix();
    for(const i of [0,1,3,0,3,2]){
      const a=i%2,b=i>>1;
      const p=new T.Vector3(x+(a-.5)*w,y+(sol?0:(b-.5)*h),z+(sol?(.5-b)*h:0)).applyMatrix4(g.matrix);
      pos.push(p.x,p.y,p.z);n.push(normale.x,normale.y,normale.z);
      couleurs.push(couleur.r,couleur.g,couleur.b);
      uv.push(((motif%4)*256+4+a*248)/1024,1-((motif>>2)*256+252-b*248)/1024);
    }
  }
  function contact(g:T.Group,x:number,y:number,z:number,w:number,h:number){
    g.updateMatrix();
    contacts.push(new T.Matrix4().makeScale(w,1,h).setPosition(x,y,z).premultiply(g.matrix));
  }
  function terminer(){
    for(const [cle,{pos,uv,n,couleurs}] of lots){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(couleurs,3));
      const m=new T.Mesh(geo,cle.endsWith('*')?allume:eclairage);
      m.receiveShadow=m.castShadow=true;monde.add(m);
    }
    // Occlusion de contact, également visible sur les profils sans ombres fines.
    const toile=document.createElement('canvas');toile.width=toile.height=64;
    const c=toile.getContext('2d')!,g=c.createRadialGradient(32,32,1,32,32,32);
    g.addColorStop(0,'#160d23a3');g.addColorStop(.52,'#1e193866');g.addColorStop(1,'#25213700');
    c.fillStyle=g;c.fillRect(0,0,64,64);
    const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(toile),transparent:true,depthWrite:false});
    const taches=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat,contacts.length);
    contacts.forEach((m,i)=>taches.setMatrixAt(i,m));
    monde.add(taches);
  }
  return {face,contact,terminer};
}
