import * as T from 'three';

// Le contour épouse le maillage animé, avec le même squelette et les mêmes
// poids. L'épaisseur est en mètres et suit la perspective de la caméra libre.
export function encrer(racine:T.Object3D) {
  const peaux:T.SkinnedMesh[]=[];
  racine.traverse(o=>{ if(o instanceof T.SkinnedMesh && o.material.name==='Coureur_tripo')peaux.push(o); });
  for (const peau of peaux) {
    const encre = new T.MeshBasicMaterial({side:T.BackSide,color:0x331931,toneMapped:false});
    encre.onBeforeCompile = sh=>{
      sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed += normal * .0032;');
    };
    const contour = new T.SkinnedMesh(peau.geometry,encre);
    contour.name='trait-illustre';
    contour.bindMode=peau.bindMode;
    contour.bind(peau.skeleton,peau.bindMatrix);
    contour.frustumCulled=false;
    peau.add(contour);
  }
}

// Les tons partent des couleurs du maillot et de la peau de chaque modèle.
// En vue illustrée on travaille en sRGB après la conversion du moteur.
// Les aplats restent attachés aux normales des membres en pleine foulée.
export function lumiereDessinee(sh:T.WebGLProgramParametersWithUniforms, actif:{value:number}) {
  sh.uniforms.uEncrage=actif;
  sh.fragmentShader='uniform float uEncrage;\n'+sh.fragmentShader.replace('#include <colorspace_fragment>', `
    #include <colorspace_fragment>
    if(uEncrage>.01) {
      vec3 albedo=pow(max(diffuseColor.rgb,vec3(0.)),vec3(.4545));
      vec3 N=normalize(normal);
      float face=abs(dot(N,normalize(vViewPosition)));
      // Repère du soleil de la ville, même pendant une rotation de caméra.
      #if NUM_DIR_LIGHTS > 0
      float soleil=dot(N,directionalLights[0].direction);
      #else
      float soleil=dot(N,vec3(0.,1.,0.));
      #endif
      float haut=dot(N,normalize(mat3(viewMatrix)*vec3(0.,1.,0.)));
      float bord=1.-smoothstep(.17,.30,face);
      float filet=(1.-smoothstep(.26,.55,face))*smoothstep(.28,.55,soleil);
      float ombre=smoothstep(-.24,-.19,soleil);
      float clair=smoothstep(.55,.6,soleil);
      float eclat=smoothstep(.82,.86,soleil);
      float tissu=smoothstep(.1,.32,albedo.g-albedo.r);
      float peau=smoothstep(.045,.13,albedo.r-albedo.g);
      float cheveux=1.-smoothstep(.09,.24,max(max(albedo.r,albedo.g),albedo.b));
      vec3 ton=albedo * mix(vec3(1.06,1.,1.),vec3(1.045,.92,.79),peau);
      ton=mix(ton,albedo*vec3(.45,.944,1.09),tissu);
      ton*=mix(vec3(.69,.66,.72),vec3(.94,.89,.84),ombre);
      ton+=clair*(albedo*vec3(.13,.135,.12)+vec3(.04,.023,0.));
      ton+=eclat*vec3(.1,.072,.037);
      // Lumière chaude, ombre de contact au creux des muscles.
      ton+=peau*vec3(.076,.03,.022);
      ton+=.045*haut*vec3(1.,.75,.65);
      ton+=smoothstep(.76,.97,haut)*vec3(.18,.15,.1);
      ton*=1.-.15*(1.-smoothstep(-.51,-.47,N.y));
      float courbe=abs(vRepos.z);
      float y=vRepos.y;
      float dos=smoothstep(.15,.55,-vReposN.x);
      float ligne=abs(y-1.356-courbe*1.18);
      float ourlet=1.-smoothstep(.001,.006,abs(y-1.046-.068*courbe));
      float bretelle=1.-smoothstep(.001,.005,abs(courbe-.072-.70*(y-1.30)));
      float passepoil=1.-smoothstep(.002,.006,abs(courbe-.13-.05*cos(y*14.)));
      float tenue=tissu*(1.-smoothstep(.01,.1,uVrac));
      float shortBas=(1.-smoothstep(.91,.97,y))*tenue;
      float pli=1.-smoothstep(.001,.004,abs(y-1.095-1.55*courbe*courbe));
      ton*=1.-.41*tenue*max(ourlet,max(bretelle*dos*smoothstep(1.24,1.3,y),.5*pli));
      float vBlanc=(1.-smoothstep(.0,.004,ligne))*dos*tenue*(1.-smoothstep(.01,.043,courbe));
      ton=mix(ton,vec3(.94,1.,.99),max(vBlanc,passepoil*shortBas*.8));
      float bande=1.-smoothstep(.002,.006,abs(y-.902+.074*courbe));
      ton*=1.-.36*shortBas*bande;
      // Rehauts sur les boucles et couture près de la taille.
      ton+=cheveux*vec3(.27,.16,.075)*smoothstep(.54,.8,haut);
      float couture=1.-smoothstep(.002,.006,abs(vRepos.y-uTaille));
      ton*=1.-.57*couture*tissu;
      ton+=filet*vec3(.95,.63,.3);
      vec3 trait=mix(vec3(.175,.081,.082),vec3(.025,.19,.21),tissu);
      // Conserver les ombres reçues sous les arbres et les auvents.
      ton *= mix(vec3(.76,.81,.92),vec3(1.),smoothstep(.05,.42,max(gl_FragColor.r,gl_FragColor.g)));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(ton,trait,.84*bord),uEncrage);
    }`);
}
