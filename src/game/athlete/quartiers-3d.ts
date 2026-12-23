import { devanture, type Devanture } from './rues-3d';
import { prairie } from './prairie';
import { finitions } from './finitions-quartiers';
import * as T from 'three';
import { REVERBERES } from './vie-quartiers';
import { aire, BANCS_BORNE, type Donnees, type P2 } from './plan-ville';
import { lettrage } from './affichage-ville';

type Bloc = (g:T.Group,x:number,y:number,z:number,w:number,h:number,p:number,c:string)=>void;
type Repere = (x:number,z:number,a?:number)=>T.Group;
type Surface = {tri(a:number[],b:number[],c:number[],n:number[],ua?:number[],ub?:number[],uc?:number[],color?:T.Color):void};
export type Facade = {x:number;z:number;angle:number;largeur:number;retrait:number;distance:number;clos:boolean};
type Batiment = Donnees['batiments'][number];

// Les deux boucles de pavillons tournent autour des placettes. L'orientation
// se déduit de la chaussée, jamais de l'ordre des sommets du cadastre.
export function voieBlanche(d:Donnees, murs:Surface, ardoises:Surface, facades:Facade[]) {
  const rues=d.routes.filter(r=>['Rue du Terpat',"Rue de l'Hélianthe",'Clos du Cerf'].includes(r.n ?? ''));
  return (b:Batiment) => {
    const p=b.p, [x,z]=p[0];
    if(x < -710 || x > -382 || z < -414 || z > -88 || b.u!=='Résidentiel' || b.h<3.8 || b.h>8.5) return false;
    const surface=Math.abs(aire(p));
    if(surface<44 || surface>145) return false;
    const mx=p.reduce((v,q)=>v+q[0],0)/p.length, mz=p.reduce((v,q)=>v+q[1],0)/p.length;
    let dist=23, dx=0, dz=0, clos=false;
    for(const r of rues) for(let i=1;i<r.l.length;i++){
      const [u,v]=r.l[i-1], a=r.l[i][0]-u, c=r.l[i][1]-v;
      const t=T.MathUtils.clamp(((mx-u)*a+(mz-v)*c)/(a*a+c*c),0,1);
      const rx=u+t*a-mx, rz=v+t*c-mz, l=Math.hypot(rx,rz);
      if(l<dist){dist=l;dx=rx;dz=rz;clos=r.n==='Clos du Cerf';}
    }
    if(!dx && !dz) return false;
    const sens=Math.sign(aire(p));
    const pans=p.map(([u,v],i)=>{
      const [e,f]=p[(i+1)%p.length], largeur=Math.hypot(e-u,f-v);
      const angle=Math.atan2(sens*(f-v),sens*(u-e));
      return {x:(u+e)/2,z:(v+f)/2,angle,largeur,score:(dx*Math.sin(angle)+dz*Math.cos(angle))/dist};
    });
    const face=pans.filter(q=>q.largeur>2.25).sort((a,b)=>b.score-a.score)[0];
    if(!face || face.score<.68) return false;
    const nx=Math.sin(face.angle),nz=Math.cos(face.angle);
    const avant=Math.max(...p.map(([u,v])=>nx*u+nz*v));
    const profondeur=([u,v]:P2)=>avant-nx*u-nz*v;
    const longueur=Math.max(...p.map(profondeur));
    const faitage=Math.min(5.5,longueur*.59);
    const hauteur=(q:P2)=>clos ? 5.85 : 2.68+Math.min(profondeur(q),faitage)*.69 - Math.max(0,profondeur(q)-faitage)*.17;
    const enduit=new T.Color(Math.round(mx)%3?'#fff9e9':'#f9dfa4');
    const toit=new T.Color('#68727f');
    // Scinder au faîtage pour fermer les pignons, y compris les plans en L.
    const contour:P2[]=[];
    for(let i=0;i<p.length;i++){
      const a=p[i],c=p[(i+1)%p.length],u=profondeur(a)-faitage,v=profondeur(c)-faitage;
      contour.push(a);
      if(u*v<0) contour.push([a[0]+(c[0]-a[0])*u/(u-v),a[1]+(c[1]-a[1])*u/(u-v)]);
      const q=pans[i], recul=profondeur([q.x,q.z]);
      if(q.largeur>2.25 && Math.cos(q.angle-face.angle)>.95)
        facades.push({...q,retrait:recul,distance:dist-profondeur([mx,mz])+recul,clos});
    }
    const haut=(a:P2)=>[a[0],hauteur(a),a[1]];
    for(let i=0;i<contour.length;i++){
      const a=contour[i],c=contour[(i+1)%contour.length];
      const [u,v]=sens>0?[a,c]:[c,a], l=Math.hypot(v[0]-u[0],v[1]-u[1]);
      if(l<.001) continue;
      const A=[u[0],0,u[1]],B=[v[0],0,v[1]],n=[(v[1]-u[1])/l,0,(u[0]-v[0])/l];
      const tex=(a:P2,h:number)=>[(n[2]*a[0]-n[0]*a[1])*.27,h/hauteur(a)];
      murs.tri(A,haut(v),B,n,tex(u,0),tex(v,hauteur(v)),tex(v,0),enduit);
      murs.tri(A,haut(u),haut(v),n,tex(u,0),tex(u,hauteur(u)),tex(v,hauteur(v)),enduit);
      if(l>3 && l<6.2 && Math.abs(n[0]*nx+n[2]*nz)<.09)
        facades.push({x:(u[0]+v[0])/2,z:(u[1]+v[1])/2,angle:Math.atan2(n[0],n[2]),largeur:l,retrait:-2,distance:0,clos});
      if(l>3 && n[0]*nx+n[2]*nz<-.96)
        facades.push({x:(u[0]+v[0])/2,z:(u[1]+v[1])/2,angle:Math.atan2(n[0],n[2]),largeur:l,retrait:-1,distance:0,clos});
    }
    const uv=(a:P2)=>[(nz*a[0]-nx*a[1])*.24,profondeur(a)*.26];
    for(const s of [-1,1]){
      const poly=contour.filter(a=>s*(profondeur(a)-faitage)>=-1e-6);
      const n=new T.Vector3(nx,0,nz).multiplyScalar(clos?0:s===-1?.69:-.17).setY(1).normalize().toArray();
      for(const [i,j,k] of T.ShapeUtils.triangulateShape(poly.map(a=>new T.Vector2(...a)),[])){
        const a=poly[i],c=poly[k],e=poly[j];
        ardoises.tri(haut(a),haut(c),haut(e),n,uv(a),uv(c),uv(e),toit);
      }
    }
    return true;
  };
}

export function quartiers(monde:T.Group,d:Donnees,facades:Facade[],bloc:Bloc,repere:Repere,massifs:[number,number,number,number][],devantures:Devanture[]) {
  const {face,contact,terminer}=finitions(monde);
  const blanc='#fffcf2', gris='#394453', verre='#47677c';
  // Repères temporaires : seuls les volumes instanciés restent dans la scène.
  function axe(x:number,z:number,a:number){
    const g=new T.Group();g.rotation.y=a;g.position.set(x,0,z);return g;
  }
  function massif(g:T.Group,x:number,z:number,taille:number){
    const p=g.localToWorld(new T.Vector3(x,0,z));
    massifs.push([p.x,p.z,p.x*11,taille]);
  }
  function fenetre(g:T.Group,x:number,y:number,w:number,h:number){
    bloc(g,x,y,.095,w+.18,h+.2,.16,blanc);
    bloc(g,x,y,.19,w,h,.05,verre);
    face(g,x,y,.217,w,h,Math.abs(Math.round(g.position.x))%3);
    bloc(g,x,y,.23,.055,h,.045,blanc);
    bloc(g,x,y-h/2-.06,.16,w+.27,.1,.33,'#dbd9cd');
  }
  for(const {x,z,angle,largeur:w,retrait,distance,clos} of facades) {
    const g=axe(x,z,angle);
    const variante=Math.abs(Math.floor(x*19+z*13))%3;
    if(retrait===-2) {
      bloc(g,0,.165,.025,w,.32,.068,'#b7b3a5');
      bloc(g,0,.353,.045,w,.056,.091,'#e1dbcb');
      if(!clos && variante===1) {
        for(let i=0;i<5;i++)massif(g,-w*.22+i*.45,.18,.52+.19*Math.sin(i));
      }
      continue;
    }
    if(retrait<0) {
      fenetre(g,0,1.54,Math.min(w*.6,2.4),1.25);
      continue;
    }
    const garage=!clos && retrait<1.6;
    const entree=!garage || w>4.5;
    const a=garage && entree ? (w-3)/2 : 0;
    const e=garage ? -1.5 : 0;
    if(garage) {
      const l=Math.min(2.65,w-.32);
      bloc(g,a,1.16,.045,l+.28,2.32,.11,'#aba8a0');
      bloc(g,a,1.14,.12,l,2.17,.09,'#f1f0e9');
      face(g,a,1.14,.167,l,2.17,4+variante);
      // Bandeau, gouttière et descente le long du tableau.
      bloc(g,0,2.48,.105,w,.09,.19,'#fff9ec');
      bloc(g,a-l/2-.06,1.25,.285,.085,2.5,.075,'#67737a');
      for(const y of [.37,1.98])bloc(g,a-l/2-.06,y,.286,.11,.08,.105,'#374652');
      bloc(g,a,1.09,.2,.24,.055,.05,gris);
      bloc(g,0,2.61,.12,w,.16,.31,gris);
      // Fenêtre de toit inclinée selon la pente du versant avant.
      const lucarne=axe(x,z,angle);
      lucarne.position.copy(g.localToWorld(new T.Vector3(a,2.67+(2.94+retrait)*.69,-2.94)));
      lucarne.rotateX(Math.atan(.69));
      bloc(lucarne,0,-.045,0,1.18,.19,1.42,'#e5e0d4');
      bloc(lucarne,0,.054,0,1.05,.025,1.26,'#364c5c');
      face(lucarne,0,.07,0,1.06,1.28,7,true);
      for(const s of [-1,1])bloc(g,a+s*(l/2+.065),1.16,.19,.108,2.29,.16,blanc);
      const longueur=T.MathUtils.clamp(distance-4.3,.8,6);
      bloc(g,a,.01,longueur/2,l+.36,.09,longueur,'#c7bbb0');
      face(g,a,.058,longueur/2,l+.36,longueur,11,true);
      contact(g,a,.061,.14,l+.74,1.68);
    }
    if(entree){
      const h=garage?2.54:5.52;
      bloc(g,e,h/2,.025,Math.min(w-.14,2.45),h,.08,['#b93e30','#c84936','#a73028'][variante]);
      bloc(g,e,1.15,.095,1.13,2.3,.12,blanc);
      bloc(g,e,1.1,.18,.98,2.2,.09,'#483331');
      face(g,e,1.1,.228,.98,2.2,8+variante);
      bloc(g,e-.35,1.07,.26,.055,.24,.05,'#e1b272');
      bloc(g,e,2.34,.32,1.65,.1,.71,gris);
      const acces=T.MathUtils.clamp(distance-4.32,.6,9);
      bloc(g,e,.018,acces/2,1.38,.075,acces,'#d7c7af');
      face(g,e,.058,acces/2,1.38,acces,11,true);
      contact(g,e,.061,.2,2.7,1.9);
      bloc(g,e,.074,.54,.87,.027,.48,'#654737');
      bloc(g,e+.59,1.41,.2,.24,.18,.16,'#e8e4d7');
      bloc(g,e,1.81,.24,.63,.54,.035,verre);
      if(!garage && acces>2) {
        for(let i=0;i<Math.min(5,Math.floor(acces));i++){
          massif(g,e+1.01,.71+i,.64+.15*Math.sin(z+i));
          if(i%2===0)massif(g,e-.99,.63+i,.59);
        }
      }
      if(!garage) {
        fenetre(g,e,3.98,1.12,1.32);
        bloc(g,e,4.84,.17,1.44,.14,.27,'#f8f3e7');
        if(variante!==1) {
          bloc(g,e,3.21,.31,1.12,.18,.25,variante?'#8f4735':gris);
          for(let j=-2;j<=2;j++) {
            bloc(g,e+j*.19,3.34,.31,.2,.13,.21,'#456646');
            bloc(g,e+j*.19,3.43,.34,.1,.086,.08,variante?'#ffcd70':'#fff4e9');
          }
        }
      }
      if(clos && w>5.3){
        for(const y of [1.53,3.98])fenetre(g,1.95,y,1.12,1.2);
        bloc(g,0,5.83,.08,w,.14,.26,gris);
      }
    }
  }

  // Le jardin de la Grosse Borne, ses lames de bois et ses bordures en acier patiné.
  const jardin=axe(-232,-213,.167);
  // Un grain stratifié suit les coordonnées de la pierre, même en tournant.
  const roche=new T.DodecahedronGeometry(1,9);
  const couleurs:number[]=[];
  const points=roche.attributes.position;
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
    const grain=Math.sin(x*75+y*44+z*82)*Math.cos(x*58+z*64);
    const veine=Math.sin(y*29+x*6+z*7+Math.sin(z*16+x*5));
    const k=1+.066*Math.sin(x*3+y*4+z*2)+.021*Math.sin(z*12+x*9)+grain*.009;
    const c=new T.Color('#796b61').lerp(new T.Color('#424a33'),T.MathUtils.smoothstep(-y,.1,.68));
    c.multiplyScalar(.94+.3*grain+.12*veine+.26*y);
    couleurs.push(c.r,c.g,c.b);
    points.setXYZ(i,k*(1.28*x+.27*y),k*(1.82*y-.32*x+.14*z),k*(.84*z+.16*x));
  }
  roche.setAttribute('color',new T.Float32BufferAttribute(couleurs,3));
  roche.computeVertexNormals();
  const borne=new T.Mesh(roche,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
  borne.position.set(-232,1.12,-213);borne.castShadow=borne.receiveShadow=true;
  monde.add(borne);
  contact(jardin,0,.024,0,4.8,3.8);
  monde.add(jardin);
  prairie(jardin,true);
  for(let i=0;i<11;i++)massif(jardin,-1.7+.3*i,.5+.28*Math.sin(i),.31+.18*Math.cos(i));
  for(let i=0;i<12;i++)massif(jardin,-12+i*2.9,-8+.68*Math.sin(i),1.28+.58*Math.sin(i*8));
  for(const [x,z] of BANCS_BORNE){
    const g=axe(x,z,.167);
    contact(g,0,.064,0,4.21,1.96);
    for(const a of [-1.29,0,1.29]) bloc(g,a,.26,0,.13,.52,.52,'#433c39');
    for(let i=-1;i<=1;i++)bloc(g,0,.54,i*.18,2.95,.075,.165,'#bb7951');
    for(const a of [-1.2,-.09]) bloc(g,a,.75,-.21,.07,.45,.065,gris);
    bloc(g,-.65,.91,-.16,1.55,.18,.065,'#c18258');
  }
  for(let i=0;i<24;i++)massif(jardin,-7+i*.59,-2.86+.71*Math.sin(i),1.22+.42*Math.cos(i));
  for(const x of [-7,-2,6,12,17]){
    bloc(jardin,x,.11,6.42,4,.27,.09,'#a25532');
    for(let i=0;i<11;i++)massif(jardin,x-1.81+i*.36,6.83,.51+.17*Math.sin(i+x));
  }
  // Les bordures s'interrompent aux carrefours des chemins existants.
  for(const [x,z,u,v] of [[-242.3,-236.3,-244.9,-229.6],[-244.9,-229.6,-250.8,-223.7],[-250.8,-223.7,-263.9,-216.7]]){
    const l=Math.hypot(u-x,v-z), n=Math.ceil(l/.24),g=axe(x,z,Math.atan2(u-x,v-z));
    for(let i=0;i<n;i++) bloc(g,0,.079,(i+.5)*l/n,2.18,.042,l/n-.013,['#cfa477','#d5ac84','#c49b78'][i%3]);
    for(let i=0;i<l;i+=.51)massif(g,1.6+i*.03,i,.64+.25*Math.sin(i*1.6));
    for(const s of [-1,1])bloc(g,1.1*s,.099,l/2,.055,.05,l,'#874831');
  }
  // Façades sur la rue du Pas des Heures, en face du groupe scolaire.
  for(const b of d.batiments){
    const [x,z]=b.p[0];
    if(x < -220 || x > -110 || z < -250 || z > -142 || b.u!=='Résidentiel' || b.h<10)continue;
    const sens=Math.sign(aire(b.p));
    b.p.forEach(([u,v],i)=>{
      const [a,c]=b.p[(i+1)%b.p.length], l=Math.hypot(a-u,c-v);
      if(l<17)return;
      const g=axe((u+a)/2,(v+c)/2,Math.atan2((c-v)*sens,(u-a)*sens));
      bloc(g,0,b.h+.12,0,l+.4,.24,1.58,gris);
      const n=Math.floor(l/7),etages=Math.round(b.h/3.1);
      for(let j=0;j<n;j++){
        const X=(j-(n-1)/2)*l/n;
        bloc(g,X-2.27,b.h/2,.06,.65,b.h,.14,j%2?'#a14337':'#e8c797');
        for(let k=1;k<etages;k++){
          const y=k*b.h/etages;
          if((k+2*j)%3===1){
            bloc(g,X-.6,y+1.02,1.42,1.67,.24,.31,'#964731');
            for(let u=-3;u<=3;u++)bloc(g,X-.6+u*.21,y+1.23,1.43,.23,.23,.33,u%2?'#396836':'#789642');
          }
          if((j+3*k)%5===0) {
            bloc(g,X,y+2.42,.77,3.75,.12,1.52,'#ba6241');
            for(let u=-3;u<=3;u++)bloc(g,X+u*.51,y+2.42,1.56,.23,.24,.12,'#fff4da');
          }
          bloc(g,X,y,.68,3.8,.22,1.42,'#e9dfca');
          bloc(g,X,y+1.09,1.36,3.8,.078,.09,gris);
          for(let m=-5;m<=5;m++)bloc(g,X+m*.37,y+.56,1.36,.046,1.08,.046,gris);
          for(const s of [-1,1])bloc(g,X+s*1.85,y+1.09,.68,.069,.08,1.36,gris);
        }
      }
    });
  }
  const ecole=repere(-219,-253,.47);
  for(let i=-1;i<=1;i++){
    const pli=axe(-219,-253,.47);
    pli.position.copy(ecole.localToWorld(new T.Vector3(i*3.35,4.84,-.64)));
    pli.rotateZ(.36);
    // Fermeture des dents de scie au-dessus des vitrages.
    const forme=new T.Shape();
    forme.moveTo(-1.675,0);
    forme.lineTo(1.675,0);
    forme.lineTo(1.675,1.26);
    forme.closePath();
    const pignon=new T.Mesh(new T.ExtrudeGeometry(forme,{depth:1.55,bevelEnabled:false}),
      new T.MeshStandardMaterial({color:'#fffbed'}));
    pignon.position.set(i*3.35,4.19,-1.23);
    pignon.castShadow=pignon.receiveShadow=true;
    ecole.add(pignon);
    bloc(pli,0,0,0,3.55,.18,2.68,'#ece8dd');
    bloc(pli,0,.115,1.31,3.61,.12,.1,'#515d62');
    bloc(ecole,i*3.35,4.19,.04,3.3,.27,.68,gris);
    bloc(ecole,i*3.35,2.08,.16,3.3,4.16,.41,blanc);
    bloc(ecole,i*3.35,1.94,.39,2.77,2.6,.12,verre);
    face(ecole,i*3.35,1.94,.459,2.77,2.6,3);
    bloc(ecole,i*3.35,1.16,.52,2.8,.081,.13,blanc);
    bloc(ecole,i*3.35,2.74,.52,2.8,.081,.13,blanc);
    for(const s of [-1,1])bloc(ecole,i*3.35+s*.53,1.94,.49,.08,2.6,.12,blanc);
  }
  lettrage(ecole,'Les Cerfs-Volants',5.7,.64,0,3.72,.47,'#206174');
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)massif(ecole,s*(2+i*.64),1.49,.97);
    bloc(ecole,s*3.65,1.27,2.14,4.1,.07,.06,blanc);
    for(let i=0;i<=22;i++)bloc(ecole,s*(1.6+i*.185),.78,2.14,.055,1.56,.055,blanc);
  }

  for(const [index,a,motif] of [[0,3.38,12],[3,1.85,13],[4,2.1,14]]){
    const [x,z]=REVERBERES[index];
    const g=axe(x,z,a);
    bloc(g,0,2.47,.1,1.25,.39,.066,gris);
    face(g,0,2.47,.137,1.23,.37,motif);
    if(motif===14){
      bloc(g,0,2.08,.1,1.25,.39,.066,gris);
      face(g,0,2.08,.137,1.23,.37,15);
    }
  }
  for(const q of devantures) devanture(q,bloc,face,massifs);
  terminer();
}
