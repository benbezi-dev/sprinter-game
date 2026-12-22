import * as T from 'three';
import { hasardLocal } from './plan-ville';
import { axeAllee, bordEchauffement } from '../dimensions-amsalem';

// Touffes en volume : le pied garde la couleur froide de l'ombre, la pointe prend le soleil.
// Un seul lot pour les deux rives de l'allée, un autre pour les fleurs.
export function prairie(parc:T.Group, jardin=false) {
  const rand=hasardLocal(814);
  const positions:number[]=[], couleurs:number[]=[];
  const trait=(x:number,y:number,z:number,c:T.Color) => {
    positions.push(x,y,z);
    couleurs.push(c.r,c.g,c.b);
  };
  const geo=()=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(couleurs,3));
    g.computeVertexNormals();
    positions.length=couleurs.length=0;
    return g;
  };
  const pied=new T.Color('#275339');
  for(let i=0;i<10;i++) {
    const a=rand()*6.28, x=Math.sin(a)*rand()*.16,z=Math.cos(a)*rand()*.16;
    const dx=Math.cos(a)*.021,dz=-Math.sin(a)*.021;
    const pointe=new T.Color(i%3?'#b7d459':'#f1df72');
    trait(x-dx,0,z-dz,pied);
    trait(x+dx,0,z+dz,pied);
    trait(x*1.52,.115+.13*rand(),z*1.52,pointe);
  }
  const herbe=geo();
  const or=new T.Color('#ff9e1d'),ivoire=new T.Color('#fffbe5');
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3, x=.045*Math.cos(a),z=.045*Math.sin(a);
    trait(0,.255,0,or);
    trait(x-.36*z,.26+x*.54,z+.36*x,ivoire);
    trait(x+.36*z,.26+x*.54,z-.36*x,ivoire);
  }
  trait(-.008,0,0,pied);trait(.008,0,0,pied);trait(0,.26,0,pied);
  const fleur=geo();
  const brins:T.Matrix4[]=[],fleurs:T.Matrix4[]=[];
  if(jardin){
    // Îlot de graminées autour de la pierre et dans les bandes de corten.
    for(let i=0;i<2400;i++){
      const a=rand()*Math.PI*2,r=1.1+rand()*1.23;
      const x=i<950?Math.cos(a)*r:[-7,-2,6,12,17][i%5]+3.86*(rand()-.5);
      const z=i<950?.72*r*Math.sin(a):6.55+.87*rand();
      const m=new T.Matrix4().makeRotationY(a).scale(new T.Vector3(1,1.05+rand()*1.34,1)).setPosition(x,.02,z);
      brins.push(m);
      if(i<950 && rand()<.09)fleurs.push(m);
    }
  } else {
    for(let i=0;i<3700;i++) {
      const a=-30+31*rand(), s=rand()<.52?-1:1;
      const z=axeAllee(a)+s*(2.1+.095*Math.sin(a*3)+.09*Math.cos(a*4.4)+rand()**1.4*2.9);
      if(z<48.23 || z>60.95 || (s<0 && a>=-16 && a<=-4 && z<bordEchauffement(a)+.13)) continue;
      if(s>0 && (a>-1.9 || a< -24))continue;
      const v=.65+.26*Math.cos(a*1.3+z)+rand()*.53;
      const m=new T.Matrix4().makeRotationY(rand()*6.28).scale(new T.Vector3(1,v,1)).setPosition(a,.049,z);
      brins.push(m);
      if(rand()<.084)fleurs.push(m);
    }
  }
  const temps={value:0};
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=sh=>{
    sh.uniforms.vent=temps;
    sh.vertexShader='uniform float vent;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 pied=instanceMatrix[3].xyz;
      float souffle=sin(pied.x*1.4+pied.z*.5+vent*1.65);
      transformed.x+=.22*position.y*souffle;
      transformed.z+=.08*position.y*cos(pied.z+vent);
    `);
  };
  for(const [g,liste] of [[herbe,brins],[fleur,fleurs]] as const) {
    const pigment=g===herbe?mat:mat.clone();
    pigment.onBeforeCompile=mat.onBeforeCompile;
    pigment.name=g===herbe?'saison-herbe':'saison-fleurs';
    const mesh=new T.InstancedMesh(g,pigment,liste.length);
    liste.forEach((m,i)=>mesh.setMatrixAt(i,m));
    mesh.receiveShadow=true;
    mesh.onBeforeRender=()=>{temps.value=performance.now()*.001};
    parc.add(mesh);
  }
}
