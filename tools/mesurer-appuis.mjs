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
  const arrivee={descente:1.5,nuage:1.25,fil:2.6,astre:2.9}[lieu.entree]||0;
  let cheville=0, tCheville=0, cote='';
  const pieds=['foot_l','foot_r'].map(n=>modele.os.get(n));
  let min=Infinity, max=-Infinity, tMin=0,tMax=0;
  for(let i=0;i<Math.round(duree*ips);i++){
    const t=i/ips;
    dessiner(t,0,true);
    const soleil=lieu.entree==='soleil' && t<=3.2;
    const zeybek=lieu.entree==='zeybek' && t>=5 && t<=6.6;
    const verifier=message=>{throw Error(lieu.boss+' à '+t.toFixed(3)+' s — '+message)};
    if(soleil || zeybek){
      const genou=modele.os.get('calf_r').getWorldPosition(new Vector3());
      const bas={genou:Infinity,pointe_l:Infinity,pointe_r:Infinity};
      for (const {o} of membres) for(let j=0;j<o.geometry.attributes.position.count;j++){
        o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld);
        if(o.name in bas) bas[o.name]=Math.min(bas[o.name],v.z);
        else if(v.distanceTo(genou)<.13) bas.genou=Math.min(bas.genou,v.z);
      }
      // Le minimum global masquerait un pied flottant si l'autre touche la piste.
      for (const [partie,h] of Object.entries(bas)) {
        const enAppui=partie!=='genou' || (soleil ? t<=1.4 : t>=5.6 && t<=6.1);
        if(!Number.isFinite(h) || h<0 || (enAppui && h>.01))
          verifier(partie+' à '+(h*1000).toFixed(2)+' mm du sol');
      }
      if(i%Math.max(1,Math.round(ips/(soleil?5:10)))===0)
        contacts[t]=Object.values(bas).map(h=>Math.round(h*1000));
    }
    for(const pied of pieds) {
      const angle=pied.quaternion.angleTo(modele.reposLocal.get(pied))*180/Math.PI;
      if(!Number.isFinite(angle) || angle>55.01) verifier(pied.name+' à '+angle+'°');
      if(angle>cheville){cheville=angle;tCheville=t;cote=pied.name}
    }
    let bas=Infinity;
    for(const {o,indices} of membres) for(const j of indices){
      const z=o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).z;
      bas=Math.min(bas,z);
    }
    if(!Number.isFinite(bas) || bas<0 || (t>=arrivee && bas>.003))
      verifier('appui le plus bas à '+(bas*1000).toFixed(2)+' mm');
    if(bas<min){min=bas;tMin=t}
    if(t>=arrivee&&bas>max){max=bas;tMax=t}
    image.push(Math.round(bas*1000));
  }
  dessiner(duree,0,true);
  if(r.geste3D || r.attitudeBoss || r.posture || r.d!==0) throw Error('Pose de sortie résiduelle');
  return {contacts,boss:lieu.boss,images:image.length,minMM:+(min*1000).toFixed(2),tMin:+tMin.toFixed(2),
    cheville:+cheville.toFixed(1),tCheville:+tCheville.toFixed(2),cote,maxSolMM:+(max*1000).toFixed(2),tMax:+tMax.toFixed(2),image};
}
