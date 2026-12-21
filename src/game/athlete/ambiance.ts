import * as T from 'three';
import { lumiere, type Instant } from './calendrier-visuel';
import type { cielVivant } from './ciel';

type Nature = 'feuilles'|'herbe'|'fleurs'|'givre';
const nom='saison-';
export function saisonnier<M extends T.Material|T.Texture>(m:M,nature:Nature):M {
  m.name=nom+nature;
  return m;
}

// Un jeu d'uniformes partagé par tous les secteurs d'une scène. La végétation
// reçoit le même soleil que les coureurs, sans recolorer les tenues ou la piste.
export function teinterParc(racine:T.Object3D) {
  const melange={value:new T.Vector4(0,0,0,1)};
  const vus=new Set<T.Material>();
  const eclat=new Map<T.MeshStandardMaterial,number>();
  racine.traverse(obj=>{
    if(!(obj instanceof T.Mesh))return;
    for(const m of Array.isArray(obj.material)?obj.material:[obj.material]) {
      if(vus.has(m))continue;
      vus.add(m);
      const id=m.name.startsWith(nom)?m.name:m.map?.name;
      if(!id?.startsWith(nom))continue;
      const nature=id.slice(nom.length) as Nature;
      if(m instanceof T.MeshStandardMaterial)eclat.set(m,m.emissiveIntensity);
      const compiler=m.onBeforeCompile, cle=m.customProgramCacheKey();
      m.customProgramCacheKey=()=>cle+'-'+id;
      m.onBeforeCompile=(sh:T.WebGLProgramParametersWithUniforms,r:T.WebGLRenderer)=>{
        compiler.call(m,sh,r);
        sh.uniforms.saisons=melange;
        sh.fragmentShader='uniform vec4 saisons;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec3 baseNature=diffuseColor.rgb;
          float valeur=dot(baseNature,vec3(.26,.64,.10));
          float vert=smoothstep(.0,.045,baseNature.g-baseNature.b);
          vec3 cuivre=vec3(1.7,.45,.095)*valeur+vec3(.042,.006,.003);
          vec3 floraison=vec3(.59,1.14,.42)*valeur;
          vec3 gel=mix(vec3(.12,.17,.22),vec3(.92,.97,1.),smoothstep(.02,.4,valeur));
          ${nature==='feuilles'?`
          vec3 saison=cuivre*saisons.x+gel*saisons.y+floraison*saisons.z+baseNature*saisons.w;
          diffuseColor.rgb=mix(baseNature,saison,mix(vert,1.,saisons.y));
          diffuseColor.rgb+=saisons.z*vec3(.043,.007,.018)*smoothstep(.2,.48,valeur);
          `:nature==='givre'?`
          diffuseColor.rgb=mix(baseNature,vec3(.87,.93,1.),.78*saisons.y);
          `:nature==='fleurs'?`
          diffuseColor.rgb=mix(baseNature,vec3(1.,.51,.59),saisons.z*.72);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.97,1.),saisons.y);
          `:`
          diffuseColor.rgb=valeur*vec3(1.26,.83,.26)*saisons.x+
            vec3(.79,.88,.99)*(.7+.6*valeur)*saisons.y+
            floraison*saisons.z+baseNature*saisons.w;
          `}
        `).replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          totalEmissiveRadiance*=1.-.94*(saisons.x+saisons.y);
        `);
      };
    }
  });
  return (date:Instant)=>{
    melange.value.fromArray(date.poids);
    const lum=.13+.87*lumiere(date).jour;
    for(const [m,intensite] of eclat)m.emissiveIntensity=intensite*lum;
  };
}

const bleu=new T.Color('#13254c'), ciel=new T.Color('#acd5f6'), hiver=new T.Color('#e3ecff');
const or=new T.Color('#ffa26d'), nuit=new T.Color('#9cbbff'), jour=new T.Color('#fff1d2');
export function ambiance(date:Instant,voute:ReturnType<typeof cielVivant>,brume:T.Fog|T.FogExp2,
  soleil:T.DirectionalLight,hemi:T.HemisphereLight) {
  const l=lumiere(date);
  voute.eclairer(l,date.poids[1]);
  brume.color.copy(bleu).lerp(ciel,l.jour).lerp(hiver,date.poids[1]*l.jour*.5).lerp(or,l.dore*.48);
  soleil.color.copy(nuit).lerp(jour,l.jour).lerp(or,l.dore*.78);
  soleil.intensity=.64+l.jour*(2.15+1.29*Math.min(1,l.haut));
  hemi.intensity=.7+.9*l.jour;
  hemi.color.copy(nuit).lerp(hiver,l.jour);
  return l;
}

// Pétales, graines, feuilles et flocons se déplacent dans le repère du monde.
// Les particules sont recyclées hors champ. Aucun émetteur collé à l'écran.
export function particules(scene:T.Scene) {
  const total=240;
  const g=new T.BufferGeometry();
  const couleur=new T.Color(), extrait=new T.Color();
  const teintes=[0xffaa37,0xf6fcff,0xffbace,0xffee8a].map(c=>new T.Color(c));
  const m=new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.84,depthWrite:false,toneMapped:false});
  g.setAttribute('position',new T.Float32BufferAttribute([-.52,0,0,0,.9,0,.52,0,0,0,-.9,0],3));
  g.setIndex([0,1,2,0,2,3]);
  const lot=new T.InstancedMesh(g,m,total);
  lot.frustumCulled=false;
  scene.add(lot);
  const pose=new T.Object3D();
  let chute=0;
  const boucle=(v:number)=>v-32*Math.floor((v+16)/32);
  return {
    animer(date:Instant, point:T.Vector3, temps:number, dt:number, visible:boolean){
      lot.visible=visible;
      if(!visible)return;
      const [a,h,p,e]=date.poids;
      const vitesse=.56*a+1.32*h+.36*p+.12*e;
      chute+=dt*vitesse;
      const t=temps*.001;
      couleur.setRGB(0,0,0);
      date.poids.forEach((v,i)=>couleur.add(extrait.copy(teintes[i]).multiplyScalar(v)));
      m.color.copy(couleur).multiplyScalar(.44+.56*lumiere(date).jour);
      lot.count=Math.round(90*a+total*h+115*p+48*e);
      for(let i=0;i<lot.count;i++){
        const phase=i*31.16;
        const x=point.x+boucle(i*1.319+Math.sin(phase+t)*.56-point.x);
        const z=point.z+boucle(i*11.737+Math.cos(phase+t*.72)*.32-point.z);
        const cycle=i*.618034-chute/8;
        pose.position.set(x,8*(cycle-Math.floor(cycle)),z);
        pose.rotation.set(Math.sin(phase+t),phase+t*1.74,phase+t);
        pose.scale.setScalar((.048*a+.029*h+.034*p+.016*e)*(.8+.24*Math.cos(phase)));
        pose.updateMatrix();
        lot.setMatrixAt(i,pose.matrix);
      }
      lot.instanceMatrix.needsUpdate=true;
    },
    dispose(){lot.removeFromParent();lot.dispose();g.dispose();m.dispose()},
  };
}
