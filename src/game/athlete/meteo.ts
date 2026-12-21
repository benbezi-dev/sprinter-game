import * as T from 'three';
import { calendrier, type DateJeu } from './calendrier-visuel';
import type { NiveauGraphique } from './graphismes';

function fondu(x:number) {
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}

// Même averse après sauvegarde et dans les scènes extérieures. La chaussée
// prend l'eau plus lentement que le ciel et sèche encore après la dernière goutte.
export function prevision(d:DateJeu) {
  const jour=(d.semaine-1)*7+(d.jour??0), {poids,minute}=calendrier(d);
  let pluie=0, eau=0, couvert=0;
  for(let decalage=-1;decalage<=0;decalage++){
    const graine=Math.imul(jour+decalage+37,2654435761)>>>0;
    const chance=Math.max(0,.66-.34*poids[3]-.78*poids[1]);
    if(graine/4294967296>chance)continue;
    const debut=395+(graine>>>7)%730;
    const t=minute-debut-decalage*1440;
    const duree=58+graine%117;
    pluie=Math.max(pluie,fondu(t/12)*fondu((duree-t)/16));
    eau=Math.max(eau,fondu(t/34)*fondu((duree+98-t)/100));
    couvert=Math.max(couvert,fondu((t+35)/39)*fondu((duree+32-t)/46));
  }
  return {pluie,eau,couvert};
}

export function intemperies(scene:T.Scene,niveau:NiveauGraphique) {
  const nombre={fluide:1550,equilibre:2350,detaille:3250}[niveau];
  const positions=new Float32Array(nombre*6);
  for(let i=0;i<nombre;i++){
    const x=Math.random()*20,z=Math.random()*20,y=Math.random()*9;
    positions.set([x,y,z,x,y,z],i*6);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3));
  const temps={value:0}, pluie={value:0}, eau={value:0}, jour={value:1};
  const centre={value:new T.Vector3()};
  const pluieMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{temps,pluie,centre,jour},
    vertexShader:`
      uniform vec3 centre;
      uniform float temps;
      varying float force;
      void main(){
        vec3 p=position;
        float baseY=p.y;
        float haut=mod(baseY-temps*10.,9.);
        p.y=haut;
        p.xz=centre.xz+mod(p.xz-centre.xz+vec2(10.)-vec2(1.05,.46)*temps,20.)-10.;
        float d=distance(cameraPosition,p);
        force=smoothstep(.35,2.,d)*(1.-smoothstep(6.,10.,d))*smoothstep(.15,.55,haut)*(1.-smoothstep(8.,8.5,haut));
        p+=float(gl_VertexID%2)*vec3(.029,.24,.013);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float force;
      uniform float pluie,jour;
      void main(){
        gl_FragColor=vec4(vec3(.74,.87,1.)*(.54+.46*jour),pluie*force*.64);
        #include <colorspace_fragment>
      }`
  });
  const traits=new T.LineSegments(geo,pluieMat);
  traits.frustumCulled=false;traits.visible=false;traits.renderOrder=1010;
  scene.add(traits);
  let cible={pluie:0,eau:0,couvert:0},couvert=0,initialise=false;

  function surface<M extends T.MeshStandardMaterial>(m:M, local=false) {
    const compiler=m.onBeforeCompile, cle=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>cle+'-chaussee-humide'+local;
    m.onBeforeCompile=(sh,r)=>{
      compiler.call(m,sh,r);
      Object.assign(sh.uniforms,{sgTemps:temps,sgPluie:pluie,sgEau:eau,sgJour:jour});
      sh.vertexShader='varying vec2 sgSol;\n'+sh.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        sgSol=${local?'position.xy':'(modelMatrix*vec4(transformed,1.)).xz'};
      `);
      sh.fragmentShader=`
        varying vec2 sgSol;
        uniform float sgTemps,sgEau,sgPluie,sgJour;
        float grainSol(vec2 p){
          vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
          a+=dot(a,a.yzx+33.33);
          return fract((a.x+a.y)*a.z);
        }
        float creux(vec2 p){
          vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(grainSol(i),grainSol(i+vec2(1.,0.)),f.x),
                     mix(grainSol(i+vec2(0.,1.)),grainSol(i+1.),f.x),f.y);
        }
      `+sh.fragmentShader.replace('#include <opaque_fragment>',`
        if(sgEau>.001){
          float relief=.74*creux(sgSol*vec2(.81,1.04))+.26*creux(sgSol*4.8);
          float seuil=.94-.24*sgEau;
          float flaque=smoothstep(seuil-.026,seuil+.023,relief)*sgEau*(1.-smoothstep(12.,38.,length(vViewPosition)));
          float reflet=1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.);
          vec2 p=sgSol*3.6;
          float onde=fract(sgTemps*1.8+grainSol(floor(p)));
          float cercle=abs(length(fract(p)-.5)-onde*.46);
          vec3 ciel=vec3(.26,.36,.48)*(.19+.81*sgJour);
          vec3 humide=outgoingLight*(1.-.26*sgEau);
          vec3 miroir=mix(humide*.64,ciel,.19+.42*reflet);
          miroir+=vec3(.27,.34,.38)*(1.-smoothstep(.005,.046,cercle))*(1.-onde)*sgPluie;
          outgoingLight=mix(humide,miroir,flaque);
        }
        #include <opaque_fragment>
      `);
    };
    return m;
  }
  return {
    surface,
    viser(d:DateJeu) {
      cible=prevision(d);
      if(!initialise){
        initialise=true;
        pluie.value=cible.pluie;eau.value=cible.eau;couvert=cible.couvert;
      }
    },
    animer(point:T.Vector3,t:number,dt:number,lumiere:number,visible=true){
      const k=1-Math.exp(-dt*1.7);
      pluie.value+=(cible.pluie-pluie.value)*k;
      eau.value+=(cible.eau-eau.value)*k;
      couvert+=(cible.couvert-couvert)*k;
      jour.value=lumiere;
      temps.value=t*.001;
      centre.value.copy(point);
      traits.visible=visible && pluie.value>.005;
      return couvert;
    },
    dispose(){scene.remove(traits);geo.dispose();pluieMat.dispose()}
  };
}
