import * as T from 'three';

/** Voûte centrée sur la caméra. Le défilement ne dépend ni du déplacement ni du nombre d'images. */
export function cielVivant(scene: T.Scene) {
  const uniforms = { temps: { value: 0 }, jour: { value: 1 }, dore: { value: 0 } };
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform float temps, jour, dore;
      float hash(vec2 p){
        vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
        a += dot(a, a.yzx + 33.33);
        return fract((a.x + a.y) * a.z);
      }
      float bruit(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float nuage(vec2 p){
        mat2 r=mat2(1.6,1.2,-1.2,1.6);
        float a=.53*bruit(p); p=r*p+11.;
        a+=.27*bruit(p); p=r*p+4.;
        a+=.14*bruit(p); p=r*p;
        return a+.06*bruit(p);
      }
      void main(){
        vec3 d=normalize(direction);
        float h=max(d.y,0.);
        vec3 horizon=mix(vec3(.016,.038,.105),vec3(.69,.86,1.),jour);
        horizon=mix(horizon,vec3(1.,.47,.21),dore*.8);
        vec3 zenith=mix(vec3(.002,.006,.034),vec3(.026,.255,.71),jour);
        vec3 ciel=mix(horizon,zenith,smoothstep(0.,.61,pow(h,.70)));
        vec2 p=d.xz*1.52/(h+.14);
        vec2 vent=vec2(temps*.105,temps*.036);
        float voile=nuage(p*.65+vent*.31);
        ciel+=smoothstep(.59,.78,voile)*.19*jour;
        float masse=nuage(p+vent);
        float densite=smoothstep(.48,.625,masse)*smoothstep(.0,.115,h);
        float relief=nuage(p+vent+vec2(.09,.12));
        float eclat=clamp(.65+(masse-relief)*3.3-.52*smoothstep(.58,.8,masse),0.,1.);
        vec3 cumulus=mix(vec3(.39,.55,.73),vec3(1.,.99,.96),eclat);
        cumulus=mix(cumulus,vec3(1.,.59,.34),dore*.56);
        ciel=mix(ciel,cumulus*(.052+.948*jour),densite);
        float halo=max(0.,dot(d,normalize(vec3(-.6,.47,-.74))));
        ciel+=vec3(1.,.8,.51)*jour*(.38*pow(halo,16.)+2.*pow(halo,670.))*(1.-densite*.84);
        gl_FragColor=vec4(ciel,1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(1, 32, 20), mat);
  dome.frustumCulled = false;
  dome.renderOrder = 1000;
  scene.add(dome);
  return {
    eclairer(jour: number, dore: number) {
      uniforms.jour.value = jour;
      uniforms.dore.value = dore;
    },
    animer(ms: number, visible = true) {
      dome.visible = visible;
      uniforms.temps.value = ms / 1000;
    },
    dispose() {
      scene.remove(dome);
      dome.geometry.dispose();
      mat.dispose();
    },
  };
}
