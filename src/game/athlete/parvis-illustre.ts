import { prairie } from './prairie';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hasardLocal } from './plan-ville';
import { bordEchauffement, axeAllee } from '../dimensions-amsalem';

// Les coordonnées sont en mètres dans le repère du terrain. Les lots restent
// fixes dans le monde lorsque le joueur longe la tribune ou revient sur ses pas.
export function illustrerParvis(parc: T.Group) {
  prairie(parc);
  const rand = hasardLocal(1938);
  const charger = (nom: string) => {
    const t = new T.TextureLoader().load(import.meta.env.BASE_URL+'athlete/'+nom+'.webp');
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const facade = charger('amsalem'), erable = charger('erable');
  erable.name='saison-feuilles';
  const mur = new T.MeshStandardMaterial({map:facade,emissiveMap:facade,emissive:0x858585,roughness:1});
  // Les baies sont répétées indépendamment de la porte pour ne jamais
  // étirer le hall à la largeur du bâtiment. Les jambages restent en relief.
  const lots: T.BufferGeometry[] = [];
  function panneau(x:number, z:number, w:number, u0:number, u1:number) {
    const g = new T.PlaneGeometry(w,2.85).rotateY(Math.PI).translate(x+.15,1.52,z);
    const uv = g.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setX(i,u0+uv.getX(i)*(u1-u0));
    lots.push(g);
  }
  // Baies vitrées au fond du hall, à six mètres des portes.
  panneau(0,67.99,3.8,.003,.204);
  for(const cote of [-1,1]) {
    panneau(cote*5.7,62.01,7.6,cote>0?.004:.602,cote>0?.398:.996);
    panneau(cote*11.4,62.01,3.8,.602,.8);
  }
  const accueil = new T.Mesh(mergeGeometries(lots),mur);
  accueil.receiveShadow=true;
  parc.add(accueil);

  const metal: T.BufferGeometry[] = [];
  function piece(g:T.BufferGeometry, couleur:number) {
    const p = g.index ? g.toNonIndexed() : g;
    const c = new T.Color(couleur), n = p.attributes.position.count;
    const v = new Float32Array(3*n);
    for(let i=0;i<n;i++)c.toArray(v,3*i);
    p.setAttribute('color',new T.BufferAttribute(v,3));
    metal.push(p);
  }
  type Pt = [number,number,number];
  function tube(a: Pt,b: Pt,r:number,c:number) {
    const v = new T.Vector3(...a), d = new T.Vector3(...b).sub(v);
    const m = v.addScaledVector(d,.5);
    const geo = new T.CylinderGeometry(r,r,d.length(),7);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
    piece(geo.translate(m.x,m.y,m.z),c);
  }
  const acier=0x30445e, reflet=0xadc2c9;
  for (const s of [-1,1]) {
    for(let j=0;j<7;j++){
      const x=.15+s*1.9*(j+1);
      piece(new T.BoxGeometry(.105,2.86,.13).translate(x,1.52,61.98),0xf5dfc2);
    }
    const a=.15+s*1.8;
    piece(new T.BoxGeometry(.16,2.54,.56).translate(a,1.35,61.78),0x1e3755);
  }
  // Couverture tendue à travées et entraits.
  const toile: T.BufferGeometry[]=[];
  for(let i=0;i<=6;i++){
    const x=.15+(i-3)*5.35;
    tube([x,3.21,64.22],[x,6.65,63.13],.083,acier);
    tube([x,6.65,63.13],[x,8,61.1],.083,acier);
    tube([x,8,61.1],[x,9.25,72.2],.067,acier);
    tube([x,3,71.9],[x,9.25,72.2],.095,acier);
    tube([x,7.43,72.1],[x,8.89,68.9],.068,acier);
    tube([x,6.65,63.13],[x,8.53,65.8],.057,acier);
    if(i>0) tube([x-5.35,9.25,72.2],[x,9.25,72.2],.064,acier);
    if(i===6)break;
    const g = new T.PlaneGeometry(5.35,11.1,12,4).rotateX(-Math.PI/2);
    const p=g.attributes.position;
    for(let k=0;k<p.count;k++)p.setY(k,8.06+1.25*(p.getZ(k)+5.55)/11.1-.38*(1-(p.getX(k)/2.675)**2));
    g.computeVertexNormals();
    toile.push(g.translate(x+2.675,0,66.65));
    for(let j=0;j<8;j++){
      const sommet=(t:number):Pt=>[x+t*5.35,8.055-1.52*t*(1-t),61.1];
      tube(sommet(j/8),sommet((j+1)/8),.044,acier);
    }
  }
  const toit=new T.Mesh(mergeGeometries(toile),new T.MeshStandardMaterial({color:0xffe6be,emissive:0x967964,roughness:1,side:T.DoubleSide}));
  toit.material.name='saison-givre';
  toit.castShadow=toit.receiveShadow=true;
  parc.add(toit);
  // Piste d'échauffement en bordure de l'allée avec un passage de chaque côté.
  let precedent:Pt|undefined;
  for(let a=-16;a<=-4;a+=1.5){
    const p:Pt=[a,1.05,bordEchauffement(a)];
    tube([a,.08,p[2]],p,.036,acier);
    tube([a-.015,.08,p[2]+.025],[a-.015,1.05,p[2]+.025],.013,reflet);
    if(precedent){
      tube(precedent,p,.04,acier);
      tube([precedent[0],1.08,precedent[2]],[a,1.08,p[2]],.012,reflet);
      for(let j=1;j<=4;j++)tube([precedent[0],1-j*.18,precedent[2]],[a,1-j*.18,p[2]],.005,reflet);
    }
    precedent=p;
  }
  // Vélo de route, haubans, fourche, rayons et guidon.
  const velo=(x:number,y:number):Pt=>[-10.4+x,y+.1,bordEchauffement(-10.4+x)+.23];
  for(const x of [-.54,.54]){
    const p=velo(x,.33);
    const arc=Math.atan((bordEchauffement(-10.1)-bordEchauffement(-10.7))/.6);
    for(const [r,t,c] of [[.33,.025,0x151828],[.302,.009,reflet]])
      piece(new T.TorusGeometry(r,t,5,32).rotateY(-arc).translate(...p),c);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      tube(p,velo(x+.28*Math.cos(a),.33+.30*Math.sin(a)),.004,reflet);
    }
  }
  const cadre: [number,number][]=[[-.54,.33],[-.09,.29],[-.21,.77],[.33,.75],[.54,.33],[-.21,.92],[.29,.94]];
  for(const [i,j] of [[0,1],[0,2],[1,2],[1,3],[2,3],[3,4],[2,5],[3,6]])tube(velo(...cadre[i]),velo(...cadre[j]),.022,i===2?0xd14237:0x163146);
  tube(velo(-.33,.94),velo(-.1,.94),.034,0x181724);
  tube(velo(.21,.94),velo(.45,.94),.028,0x181724);
  const sac=velo(2.1,.18);
  piece(new T.SphereGeometry(1,12,8).scale(.31,.185,.16).translate(...sac),0x213566);
  for(const d of [-.16,.16])piece(new T.TorusGeometry(.164,.019,5,18).rotateY(1.57).translate(sac[0]+d,sac[1],sac[2]),0xdf393e);
  // Projecteurs de la zone d'échauffement.
  const matX=2.4,matZ=55.8;
  tube([matX,0,matZ],[matX,8.35,matZ],.09,0x899aa3);
  tube([matX-.05,0,matZ-.05],[matX-.05,8.35,matZ-.05],.036,0xe6e1d5);
  for(const z of [-.57,0,.57])for (const y of [8.37,8.93]){
    piece(new T.BoxGeometry(.22,.45,.5).rotateX(-.14).translate(matX,y,matZ+z),acier);
    piece(new T.BoxGeometry(.04,.31,.36).rotateX(-.14).translate(matX-.125,y,matZ+z),0xfff8de);
  }
  tube([matX,8.65,matZ-.78],[matX,8.65,matZ+.78],.046,acier);
  // Cadres des vitrages, linteaux et appuis en saillie.
  for(const s of [-1,1]){
    for(let i=0;i<6;i++) {
      const x=.15+s*(2.85+1.9*i);
      piece(new T.BoxGeometry(1.59,.094,.21).translate(x,.78,61.935),0xffedcd);
      for(const d of [-.74,.74]) piece(new T.BoxGeometry(.061,1.48,.117).translate(x+d,1.54,61.96),0x1d3b59);
    }
    const volet = new T.BoxGeometry(1.21,.09,.09).rotateY(s*1.157);
    for(const y of [.17,2.36]) piece(volet.clone().translate(.15+s*1.44,y,62.57),acier);
  }
  // Un tronc, des charpentières et plusieurs bouquets à des profondeurs distinctes.
  for(const [x,z] of [[-18,49.3],[9,51],[16,54]]) {
    tube([x,0,z],[x+.09,3.8,z],.18,0x714832);
    tube([x-.135,0,z-.045],[x-.03,3.8,z-.11],.056,0x9c6a43);
    for(let i=0;i<5;i++){
      const a=i*2.4;
      tube([x+.09,2.1+i*.12,z],[x+Math.sin(a)*1.48,3.98,z+Math.cos(a)*1.48],.076,0x694331);
    }
  }
  // Garde-corps le long du nez des gradins et lisses sous les sièges.
  for(const s of [-1,1]){
    for (const y of [3.27,3.5,3.81]) tube([.15+s*1.86,y,62.43],[.15+s*13.53,y,62.43],.024,acier);
    for(let j=0;j<=9;j++) {
      const x=.15+s*(1.86+j*1.29);
      tube([x,2.82,62.43],[x,3.82,62.43],.031,acier);
    }
  }
  const accessoires=new T.Mesh(mergeGeometries(metal),new T.MeshStandardMaterial({vertexColors:true,roughness:.7}));
  accessoires.castShadow=accessoires.receiveShadow=true;
  parc.add(accessoires);

  // Rameaux et massifs peints. Plusieurs orientations gardent les volumes
  // visibles de côté sans faire pivoter le feuillage avec la caméra.
  const plantes = new T.MeshStandardMaterial({map:erable,emissiveMap:erable,emissive:0x797366,side:T.DoubleSide,alphaTest:.47,roughness:1});
  function vegetaux(rect:number[],poses:number[][],croises=2){
    if (!poses.length) return;
    const [u,v,w,h] = rect;
    const geo=new T.PlaneGeometry(1,1,4,3).translate(0,.5,0);
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const a=uv.getX(i),b=uv.getY(i);
      geo.attributes.position.setZ(i,.35*(a-.5)**2*b);
      uv.setXY(i,u+a*w,v+b*h);
    }
    const m = new T.InstancedMesh(geo,plantes,poses.length*croises);
    const obj=new T.Object3D();
    let k=0;
    for(const [x,y,z,largeur,hauteur,angle] of poses) for(let j=0;j<croises;j++){
      obj.position.set(x,y,z);
      obj.rotation.y=angle+j*Math.PI/croises;
      obj.scale.set(largeur,hauteur,largeur);
      obj.updateMatrix();
      m.setMatrixAt(k++,obj.matrix);
    }
    m.castShadow=true;
    parc.add(m);
  }
  // Ombres des bouquets de feuilles. Une empreinte irrégulière par groupe
  // reste lisible sur une carte d'ombres de 512 px, même en mouvement.
  const image=document.createElement('canvas');
  image.width=image.height=512;
  const c=image.getContext('2d')!;
  c.fillStyle='#372752';
  for(let i=0;i<80;i++){
    const angle=rand()*Math.PI*2, r=180*Math.sqrt(rand());
    const x=256+r*Math.cos(angle),y=256+r*Math.sin(angle);
    for(let j=0;j<42;j++){
      const t=rand()*6.28, dist=rand()*56;
      c.beginPath();
      c.ellipse(x+Math.cos(t)*dist,y+Math.sin(t)*dist,4+rand()*9,3+rand()*4,t,0,Math.PI*2);
      c.fill();
    }
  }
  const ombre=new T.CanvasTexture(image);
  ombre.colorSpace=T.SRGBColorSpace;
  const branches=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:ombre,opacity:.3,transparent:true,depthWrite:false,toneMapped:false}),7);
  const pose=new T.Object3D();
  for(const [i,[a,n,d]] of [[-21,51.4,4],[-19.3,53.35,4.7],[-18.4,50.7,4.3],[-15,53.9,5],[-13.65,52,3.8],[-8.5,58.4,4],[-5,60,3.2]].entries()){
    pose.position.set(a,.102,n);
    pose.scale.set(d,1,d*(.77+.3*rand()));pose.rotation.y=rand()*6;pose.updateMatrix();
    branches.setMatrixAt(i,pose.matrix);
  }
  parc.add(branches);
  const herbes:number[][]=[], buissons:number[][]=[];
  for(let a=-28;a<-.6;a+=.17){
    for(const s of [-1,1]){
      const n=axeAllee(a)+s*(1.99+rand()*.23);
      if (n>58.45 || n<48.3 || (s<0 && a>-16 && a<-4))continue;
      herbes.push([a,.025,n,.78+.44*rand(),.19+.23*rand(),rand()*3]);
      if(s>0 && a>-13 && rand()<.19)buissons.push([a,.01,n+.7,1.55, .8+.5*rand(),rand()*3]);
    }
  }
  for(let i=0;i<180;i++){
    const a=-18+12*rand();
    const n=axeAllee(a)+2.12+rand()*2.2;
    if(n<58.7)herbes.push([a,.01,n,.8+rand()*.45,.22+.18*rand(),rand()*3]);
  }
  for(const a of [-9,-7,-5,4,6,8,10,12])buissons.push([a,0,61.17,2,1.06,rand()*3]);
  vegetaux([.504,.117,.492,.267],herbes);
  vegetaux([.002,.115,.484,.31],buissons,3);
  vegetaux([.51,.648,.483,.348],[[9,2.42,51,9,7.58,1],[16,2.42,54,10,8.58,0],[-18,2.42,49.3,6.7,6.58,1.2]],3);
  vegetaux([.004,.573,.48,.42],[[-17.1,2.67,50.82,5.6,3.1,-1.23],[-16.1,3.18,50.7,4.6,3.4,-1.06],[-15,3.75,52.2,5.2,2.7,-1.7],[-18,2.94,49.35,5.5,3.9,.45],[-19.1,3.12,49.45,5.7,3.5,-.88]],1);
}
