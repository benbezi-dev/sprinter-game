// Dans la console de tools/apercu-attitudes.html?pause&boss=zeybek
// (await import('/tools/mesurer-appuis.mjs')).mesurerAppuis(window.banc)
// Vérification indépendante du calcul de jeu, sur les sommets effectivement animés.
import { Vector3 } from 'three';
export function mesurerAppuis(banc, ips=30) {
  const {modele, duree, dessiner, lieu, r}=banc;
  const membres=[];
  modele.racine.traverse(o=>{
    if(!o.isSkinnedMesh || !o.visible) return;
    const {skinIndex:os,skinWeight:w}=o.geometry.attributes;
    const pieds=o.skeleton.bones.map(b=>/^(foot|ball)_[lr]$/.test(b.name));
    const indices=[];
    for(let i=0;i<os.count;i++){
      let total=0;
      for(let j=0;j<4;j++) if(pieds[os.getComponent(i,j)]) total+=w.getComponent(i,j);
      if(total>.1) indices.push(i);
    }
    if(indices.length) membres.push({o,indices});
  });
  const contacts={}, image=[], v=new Vector3();
  if(!membres.length) throw Error('Aucun pied mesurable');
  const arrivee={descente:1.9,nuage:1.65,fil:2.9,astre:3.26}[lieu.entree]||0;
  let cheville=0, tCheville=0, cote='';
  const pieds=['foot_l','foot_r'].map(n=>modele.os.get(n));
  let min=Infinity, max=-Infinity, tMin=0,tMax=0;
  for(let i=0;i<Math.round(duree*ips);i++){
    const t=i/ips;
    dessiner(t,0,true);
    if((lieu.entree==='soleil' && i%Math.round(ips/5)===0 && t<=3.2)
       || (lieu.entree==='zeybek' && i%Math.round(ips/10)===0 && t>=5 && t<=6.6)){
      const genou=modele.os.get('calf_r').getWorldPosition(new Vector3());
      const bas={genou:Infinity,pointe_l:Infinity,pointe_r:Infinity};
      for (const {o} of membres) for(let j=0;j<o.geometry.attributes.position.count;j++){
        o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld);
        if(o.name in bas) bas[o.name]=Math.min(bas[o.name],v.z);
        else if(v.distanceTo(genou)<.13) bas.genou=Math.min(bas.genou,v.z);
      }
      contacts[t]=Object.values(bas).map(h=>Math.round(h*1000));
    }
    for(const pied of pieds) {
      const angle=pied.quaternion.angleTo(modele.reposLocal.get(pied))*180/Math.PI;
      if(angle>cheville){cheville=angle;tCheville=t;cote=pied.name}
    }
    let bas=Infinity;
    for(const {o,indices} of membres) for(const j of indices){
      const z=o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).z;
      bas=Math.min(bas,z);
    }
    if(!Number.isFinite(bas)) throw Error('Coordonnées invalides à '+t);
    if(bas<min){min=bas;tMin=t}
    if(t>=arrivee&&bas>max){max=bas;tMax=t}
    image.push(Math.round(bas*1000));
  }
  dessiner(duree,0,true);
  if(r.geste3D || r.attitudeBoss || r.posture || r.d!==0) throw Error('Pose de sortie résiduelle');
  return {contacts,boss:lieu.boss,images:image.length,minMM:+(min*1000).toFixed(2),tMin:+tMin.toFixed(2),
    cheville:+cheville.toFixed(1),tCheville:+tCheville.toFixed(2),cote,maxSolMM:+(max*1000).toFixed(2),tMax:+tMax.toFixed(2),image};
}
