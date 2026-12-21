import * as T from 'three';

/** Panorama cylindrique animé, identique sur tous les téléphones. Le dégradé
 * reste visible pendant le chargement, en vue verticale et sous l'horizon. */
export function cielVivant(scene: T.Scene) {
  const pret = { value: 0 };
  const texture = new T.TextureLoader().load(import.meta.env.BASE_URL+'athlete/ciel.webp', () => { pret.value = 1; });
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = T.MirroredRepeatWrapping;
  const uniforms = { temps: {value:0}, jour: {value:1}, dore: {value:0}, pret, panorama: {value:texture} };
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
      uniform float temps, jour, dore, pret;
      uniform sampler2D panorama;
      void main(){
        vec3 d=normalize(direction);
        float h=max(d.y,0.);
        float u=atan(d.z,d.x)*.318309886-.057+temps*.0018;
        float v=clamp(h*1.93+.065,0.,1.);
        vec3 horizon=mix(vec3(.016,.038,.105),vec3(.62,.82,1.),jour);
        horizon=mix(horizon,vec3(1.,.47,.21),dore*.8);
        vec3 zenith=mix(vec3(.002,.006,.034),vec3(.004,.132,.57),jour);
        vec3 ciel=mix(horizon,zenith,smoothstep(0.,.61,pow(h,.70)));
        vec3 nuages=texture2D(panorama,vec2(u,v)).rgb;
        nuages=mix(nuages,nuages*vec3(1.3,.57,.42)+vec3(.12,.025,.02),dore);
        nuages=mix(nuages*vec3(.027,.04,.095)+vec3(.003,.006,.02),nuages,jour);
        ciel=mix(ciel,nuages,pret*smoothstep(-.02,.08,h)*(1.-smoothstep(.88,1.,v)));
        float halo=max(0.,dot(d,normalize(vec3(.43,.48,.91))));
        ciel+=vec3(1.,.63,.24)*jour*(.21*pow(halo,57.)+1.6*pow(halo,1900.));
        gl_FragColor=vec4(ciel,1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(1,32,20), mat);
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
      texture.dispose();
      mat.dispose();
    },
  };
}
