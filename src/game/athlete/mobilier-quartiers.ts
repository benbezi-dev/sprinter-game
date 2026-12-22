import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CYCLES, CORBEILLES, REVERBERES } from './vie-quartiers';

type Pt=[number,number,number];

// Les pièces courbes sont fusionnées une fois, par quartier. Tous les
// diffuseurs utilisent le même réglage nocturne que le reste de la ville.
export function mobilier(monde:T.Group, lampe:T.Material) {
  const lots:T.BufferGeometry[][]=[[],[]], diffuseurs:T.BufferGeometry[]=[];
  const base=new T.Matrix4();
  function piece(geo:T.BufferGeometry,c:number){
    const g=geo.index ? geo.toNonIndexed():geo;
    g.applyMatrix4(base);
    const teinte=new T.Color(c), tab=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<tab.length;i+=3)teinte.toArray(tab,i);
    g.setAttribute('color',new T.BufferAttribute(tab,3));
    lots[base.elements[12]<-350?0:1].push(g);
  }
  function axe(a:Pt,b:Pt,r:number,ton:number){
    const p=new T.Vector3(...a),d=new T.Vector3(...b).sub(p);
    const g=new T.CylinderGeometry(r,r,d.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));
    const m=p.addScaledVector(d,.5);
    piece(g.translate(m.x,m.y,m.z),ton);
  }
  const nuit=0x203245, inox=0xa7babf;
  for(const [x,z] of REVERBERES) {
    base.makeTranslation(x,0,z);
    piece(new T.CylinderGeometry(.047,.084,4.1,10).translate(0,2,0),nuit);
    piece(new T.CylinderGeometry(.095,.13,.61,10).translate(0,.27,0),nuit);
    piece(new T.CylinderGeometry(.17,.064,.16,10).translate(0,4.08,0),nuit);
    diffuseurs.push(new T.CylinderGeometry(.29,.156,.29,10).translate(x,4.3,z));
    piece(new T.CylinderGeometry(.08,.395,.13,12).translate(0,4.48,0),nuit);
    piece(new T.CylinderGeometry(.4,.4,.047,12).translate(0,4.414,0),nuit);
    for(const s of [-1,1])axe([s*.14,4.11,0],[s*.31,4.42,0],.024,nuit);
  }
  for(const [x,z] of CORBEILLES){
    base.makeTranslation(x,0,z);
    piece(new T.CylinderGeometry(.259,.24,.87,16).translate(0,.43,0),nuit);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      piece(new T.BoxGeometry(.076,.77,.038).translate(0,.45,.254).rotateY(a),i%2?0x966546:0xb3774a);
    }
    piece(new T.TorusGeometry(.24,.041,6,16).rotateX(Math.PI/2).translate(0,.882,0),inox);
  }
  for(const [x,z,a] of CYCLES){
    base.makeRotationY(a).setPosition(x,.025,z);
    for(const s of [-1,1]){
      const u=s*.535;
      piece(new T.TorusGeometry(.324,.03,6,28).translate(u,.355,0),0x212632);
      piece(new T.TorusGeometry(.297,.012,4,24).translate(u,.355,0),inox);
      for(let j=0;j<10;j++)axe([u,.355,0],[u+.3*Math.cos(.628*j),.355+.3*Math.sin(.628*j),0],.004,inox);
      axe([s*.3,0,-.17],[s*.3,.79,-.17],.026,nuit);
    }
    axe([-.3,.79,-.17],[.3,.79,-.17],.026,nuit);
    const cadre:Pt[]=[[-.535,.355,0],[-.07,.33,0],[-.24,.82,0],[.32,.81,0],[.535,.355,0],[-.28,.97,0],[.25,1.03,0]];
    for(const [i,j] of [[0,1],[0,2],[1,2],[1,3],[2,3],[3,4],[2,5],[3,6]])axe(cadre[i],cadre[j],.023,i===3?nuit:x < -350 ? 0x296a8b : x < -218 ? 0xe9a33e : 0xd54d2c);
    axe([-.4,.97,0],[-.16,.97,0],.041,0x231e21);
    axe([.25,1.03,-.21],[.25,1.03,.21],.019,nuit);
    piece(new T.TorusGeometry(.09,.013,4,16).translate(-.07,.33,.06),inox);
  }
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.7});
  for(const pieces of lots) {
    const mesh=new T.Mesh(mergeGeometries(pieces),mat);
    mesh.castShadow=mesh.receiveShadow=true;monde.add(mesh);
  }
  monde.add(new T.Mesh(mergeGeometries(diffuseurs),lampe));

  // Un dégradé partagé pour les halos et les plages de lumière au sol.
  // Pas de passe d'éclairage supplémentaire par lampadaire sur mobile.
  const cv=document.createElement('canvas');
  cv.width=cv.height=128;
  const c=cv.getContext('2d')!, halo=c.createRadialGradient(64,64,0,64,64,64);
  halo.addColorStop(0,'#ffecb6');
  halo.addColorStop(.38,'#ffbb7485');
  halo.addColorStop(1,'#ffb05c00');
  c.fillStyle=halo;c.fillRect(0,0,128,128);
  const texture=new T.CanvasTexture(cv);
  texture.colorSpace=T.SRGBColorSpace;
  const params={transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0,map:texture};
  const rayons=new T.SpriteMaterial(params),sol=new T.MeshBasicMaterial(params);
  const taches=new T.InstancedMesh(new T.PlaneGeometry(10,10).rotateX(-Math.PI/2),sol,REVERBERES.length);
  REVERBERES.forEach(([x,z],i)=>{
    const lueur=new T.Sprite(rayons);
    lueur.position.set(x,4.29,z);
    lueur.scale.setScalar(2.4);
    monde.add(lueur);
    taches.setMatrixAt(i,new T.Matrix4().makeTranslation(x,.122,z));
  });
  monde.add(taches);
  return (nuit:number)=>{
    rayons.visible=sol.visible=nuit>.01;
    rayons.opacity=.39*nuit;
    sol.opacity=.24*nuit;
  };
}
