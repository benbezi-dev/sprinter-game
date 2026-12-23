import type { lumiere } from './calendrier-visuel';
import * as T from 'three';

/** Panorama cylindrique animé, identique sur tous les téléphones. Le dégradé
 * reste visible pendant le chargement, en vue verticale et sous l'horizon. */
export function cielVivant(scene: T.Scene) {
  const pret = { value: 0 };
  const texture = new T.TextureLoader().load(import.meta.env.BASE_URL+'athlete/ciel.webp', () => { pret.value = 1; });
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = T.MirroredRepeatWrapping;
  const uniforms = { couvert:{value:0}, soleil:{value:new T.Vector3(.43,.48,.91).normalize()}, hiver:{value:0}, temps: {value:0}, jour: {value:1}, dore: {value:0}, pret, panorama: {value:texture} };
  const mat = new T.ShaderMaterial({
    uniforms, side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform float temps, jour, dore, pret, hiver, couvert;
      uniform vec3 soleil;
      uniform sampler2D panorama;
      void main(){
        vec3 d=normalize(direction);
        float h=max(d.y,0.);
        float u=atan(d.z,d.x)*.318309886-.057+temps*.0045;
        float v=clamp(h*1.93+.065,0.,1.);
        vec3 horizon=mix(vec3(.016,.038,.105),vec3(.62,.82,1.),jour);
        horizon=mix(horizon,vec3(1.,.47,.21),dore*.8);
        vec3 zenith=mix(vec3(.002,.006,.034),vec3(.004,.132,.57),jour);
        vec3 ciel=mix(horizon,zenith,smoothstep(0.,.61,pow(h,.70)));
        // Éviter la rupture du niveau de détail à la couture de l'azimut.
        vec2 tangente=vec2(-d.z,d.x)*.318309886/max(.0001,dot(d.xz,d.xz));
        vec2 du=vec2(dot(tangente,dFdx(d.xz)),dot(tangente,dFdy(d.xz)));
        vec2 dv=vec2(dFdx(v),dFdy(v));
        vec3 nuages=textureGrad(panorama,vec2(u,v),vec2(du.x,dv.x),vec2(du.y,dv.y)).rgb;
        nuages=mix(nuages,nuages*vec3(1.3,.57,.42)+vec3(.12,.025,.02),dore);
        nuages=mix(nuages*vec3(.027,.04,.095)+vec3(.003,.006,.02),nuages,jour);
        ciel=mix(ciel,nuages,pret*smoothstep(-.02,.08,h)*(1.-smoothstep(.88,1.,v)));
        ciel=mix(ciel,vec3(.69,.78,.9),jour*hiver*.39);
        float halo=clamp(dot(d,soleil),0.,1.);
        vec3 lune=normalize(vec3(-soleil.x,.48,-soleil.z));
        float eclat=clamp(dot(d,lune),0.,1.);
        vec2 grille=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*98.;
        float graine=fract(sin(dot(floor(grille),vec2(41.39,17.1)))*1407.19);
        float etoile=step(.987,graine)*(1.-smoothstep(.0,.13,length(fract(grille)-.5)));
        ciel+=(1.-jour)*smoothstep(.02,.22,h)*vec3(.64,.79,1.)*(
          .22*pow(eclat,160.)+smoothstep(.99953,.99968,eclat)+etoile*(.64+.3*sin(temps*1.6+1200.*graine)));
        ciel+=vec3(.77,.21,.066)*dore*pow(halo,8.);
        ciel+=vec3(1.,.63,.24)*jour*(.21*pow(halo,57.)+1.6*pow(halo,1900.));
        // Les nuages bas avancent plus vite que le panorama, et restent
        // lisibles au crépuscule quand une averse masque le soleil.
        vec3 bas=textureGrad(panorama,vec2(u*2.+temps*.002,v*.79+.09),vec2(du.x*2.,dv.x*.79),vec2(du.y*2.,dv.y*.79)).rgb;
        float volume=smoothstep(.15,.83,bas.r)*smoothstep(.0,.13,h)*(1.-smoothstep(.83,1.,v));
        vec3 coton=mix(vec3(.067,.093,.15),vec3(.98,.97,1.),jour);
        ciel=mix(ciel,coton,volume*.24);
        vec3 gris=mix(vec3(.013,.026,.057),vec3(.22,.31,.43),jour);
        ciel=mix(ciel,gris*(.76+volume*.62),couvert*.84);
        gl_FragColor=vec4(ciel,1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(1,32,20), mat);
  dome.frustumCulled = false;
  dome.renderOrder = 1000;
  scene.add(dome);
  return {
    eclairer({jour,dore,x,haut,z}:ReturnType<typeof lumiere>,hiver:number) {
      uniforms.soleil.value.set(x,haut,z).normalize();
      uniforms.hiver.value=hiver;
      uniforms.jour.value = jour;
      uniforms.dore.value = dore;
    },
    couvrir(taux:number){uniforms.couvert.value=taux},
    animer(ms: number, visible = true) {
      dome.visible = visible;
      uniforms.temps.value = ms / 1000;
    },
    dispose() {
      scene.remove(dome);
      dome.geometry.dispose();
      texture.dispose();
      mat.dispose();
    },
  };
}
