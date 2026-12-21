import * as T from 'three';
import { SprinterCore } from '../engine';
import { VOITURES, type Donnees, type P2 } from './plan-ville';
import { POSTURES } from './postures';
import type { Ville } from './ville';
import type { VoisinId } from './quartier';
import { hauteur, HAIES, PLANCHE, type Coureur, type Discipline } from './defis-rue';

// Une ligne droite du vrai réseau. Réserver du recul pour la caméra,
// et une zone de décélération après la ligne. Les deux sens sont possibles.
export function ligneDroite(routes:Donnees['routes'], [x,z]:P2) {
  let meilleur=Infinity, choix:{x:number;z:number;dx:number;dz:number}|undefined;
  for(const r of routes) {
    if(!VOITURES.has(r.t) || r.w<5.5 || r.t==='service')continue;
    for(let i=1;i<r.l.length;i++){
      const [a,b]=r.l[i-1],[u,v]=r.l[i];
      const d=Math.hypot(u-a,v-b);
      if(d<86)continue;
      for(const signe of [1,-1]){
        const dx=(u-a)*signe/d, dz=(v-b)*signe/d;
        const ox=signe>0?a:u, oz=signe>0?b:v;
        const avance=Math.max(12,Math.min(d-74,dx*(x-ox)+dz*(z-oz)));
        const departX=ox+dx*avance,departZ=oz+dz*avance;
        const cout=Math.hypot(x-departX,z-departZ);
        if(cout<meilleur){meilleur=cout;choix={x:departX,z:departZ,dx,dz}}
      }
    }
  }
  return choix;
}

export function pisteExpress(ville:Ville, ep:Discipline, id:VoisinId) {
  const rue=ville.ouvrirRue(id);
  const {x,z,dx,dz}=rue.axe;
  const groupe=new T.Group();
  groupe.rotation.y=-Math.atan2(dz,dx);
  groupe.position.set(x,0,z);
  rue.scene.add(groupe);
  const cube=new T.BoxGeometry(), materiaux=new Map<number,T.MeshLambertMaterial>();
  function bloc(x:number,y:number,z:number,w:number,h:number,l:number,c:number) {
    if(!materiaux.has(c))materiaux.set(c,new T.MeshLambertMaterial({color:c}));
    const b=new T.Mesh(cube,materiaux.get(c));
    b.scale.set(w,h,l);b.position.set(x,y,z);groupe.add(b);
    return b;
  }
  const saut=ep==='longueur';
  if(saut)bloc(35,.116,0,10,.024,3.8,0xf2bd79);
  for(const ligne of [0,saut?PLANCHE:60])bloc(ligne,.13,0,.19,.012,4.2,0xffffff);
  // Marquage temporaire d'une course de quartier.
  for(let i=0;i<=(saut?30:60);i+=5)for(const cote of [-1,1]){
    bloc(i,.13,cote*1.95,1.35,.014,.08,0xffcf44);
    if(i%10===0){
      bloc(i,.14,cote*2.2,.35,.05,.35,0x293a4c);
      bloc(i,.32,cote*2.2,.18,.34,.18,0xff6724);
      bloc(i,.36,cote*2.2,.185,.07,.185,0xfff4da);
    }
  }
  const obstacles:T.Mesh[][][]=[[],[]];
  const positions=[0,0];
  const camera=new T.PerspectiveCamera(54,1,.12,375);
  const centre=new T.Vector3();
  for(let i=0;i<2;i++){
    const lateral=i?-.78:.78;
    if(ep==='haies')for(const x of HAIES){
      const barre=[bloc(x,.79,lateral,.08,.105,1.24,0xfff4e3)];
      for(const s of [-1,1]){
        barre.push(bloc(x,.45,lateral+s*.56,.055,.65,.055,0x163867));
        barre.push(bloc(x,.79,lateral+s*.34,.09,.11,.15,0x163867));
      }
      obstacles[i].push(barre);
    }
  }
  function dessiner(etats:Coureur[]) {
    centre.set(x+dx*etats[0].x,0,z+dz*etats[0].x);
    const aspect=rue.aspect();
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}
    const recul=Math.max(4.5,2.95/aspect);
    camera.position.set(centre.x-dx*recul,2.42,centre.z-dz*recul);
    camera.lookAt(centre.x+dx*3,1.08,centre.z+dz*3);
    camera.updateMatrixWorld();
    rue.personnes.forEach((p,i)=>{
      const c=etats[i], cote=i?-.78:.78;
      p.pos.set(x+dx*c.x-dz*cote,0,z+dz*c.x+dx*cote);
      p.dir.set(dx,0,dz);
      p.marche=p.court=!!c.v && !c.fin;
      // Phase et longueur d'appui du moteur de course, sur le gabarit Pro du passant.
      const corps=p.corps;
      corps.d=c.x;corps.v=p.marche?c.v:0;
      const pas=(SprinterCore as any).Runner.prototype.strideLength.call(corps);
      corps.stride+=Math.PI*(c.x-positions[i])/pas;
      positions[i]=c.x;
      const phase=c.appel>=0 && c.portee>0 ? Math.min(1,(c.x-c.appel)/c.portee) : 0;
      const bond=phase ? POSTURES.bond(phase,1) : undefined;
      if(bond) {
        bond.w=Math.min(1,Math.sin(Math.PI*phase)*2);
        if(saut){
          const k=Math.min(1,Math.max(0,(phase-.42)/.42));
          for(const j of bond.jambes!){j[0]+=(1.15-j[0])*k;j[1]+=(.82-j[1])*k}
        }
      }
      p.placer();
      p.peindre(camera,rue.sol,bond);
      p.enVol(hauteur(c,ep));
      if(ep==='haies' && c.chutes.length)
        for(const j of c.chutes)for(const b of obstacles[i][j])b.position.y=.17;
    });
    rue.afficher(camera,centre);
  }
  return {dessiner,fermer(){
    rue.scene.remove(groupe);
    materiaux.forEach(m=>m.dispose());cube.dispose();
    rue.fermer();
  }};
}
