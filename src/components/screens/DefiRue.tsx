import { useEffect, useRef, useState } from 'react';
import { dans } from '@/game/athlete/mots';
import { type Athlete } from '@/game/athlete/regles';
import { VOISINS, type VoisinId } from '@/game/athlete/quartier';
import type { Ville } from '@/game/athlete/ville';
import { pisteExpress } from '@/game/athlete/piste-express';
import { adversaire, avancerDefi, coureur, foulee, HAIES, impulsion, nomsEpreuves, piloterRival, PLANCHE, recompense } from '@/game/athlete/defis-rue';

export function DefiRue({ville,a,id,quitter,enregistrer}:{ville:Ville;a:Athlete;id:VoisinId;quitter:()=>void;enregistrer:()=>void}) {
  const [r]=useState(()=>adversaire(a,id));
  const [phase,setPhase]=useState<'invite'|'course'|'fin'|'erreur'>('invite');
  const [{moi,autre}]=useState(()=>({moi:coureur(),autre:coureur()}));
  const temps=useRef(0);
  const [resultat,setResultat]=useState({gagne:false,xp:0,pop:0});
  const [,maj]=useState(0);
  const ep=r.discipline, saut=ep==='longueur', v=VOISINS[id];
  const instruction=ep==='sprint'?dans(['Tape en rythme sur Courir jusqu’à la ligne.','Tap Run steadily to the finish.']):
    saut?dans(['Tape sur Courir puis saute juste avant la planche blanche.','Tap Run and jump just before the white board.']):
    dans(['Tape sur Courir et saute quand le bouton devient jaune.','Tap Run and jump when the button turns yellow.']);
  useEffect(()=>{
    if(phase!=='course')return;
    let piste:ReturnType<typeof pisteExpress>;
    try {
      piste=pisteExpress(ville,ep,id);
    } catch {setPhase('erreur');return}
    let precedent=0,raf=0,dernier=0;
    const reprendre=()=>{precedent=0};
    document.addEventListener('visibilitychange',reprendre);
    const boucle=(t:number)=>{
      let pas=precedent?Math.max(0,Math.min(.08,(t-precedent)/1000)):0;
      precedent=t;
      if(document.hidden)pas=0;
      while(pas>0){
        const dt=Math.min(1/120,pas);
        temps.current+=dt;pas-=dt;
        avancerDefi(moi,ep,temps.current,dt,8.2+.018*a.stats.vitesse);
        piloterRival(autre,r,temps.current,dt);
      }
      try{piste.dessiner([moi,autre])}catch{setPhase('erreur');return}
      if(t-dernier>=40){maj(n=>n+1);dernier=t}
      if(moi.fin && autre.fin){
        const gagne=saut?moi.fin>autre.fin:moi.fin<autre.fin;
        setResultat({gagne,...recompense(a,r,gagne)});
        enregistrer();setPhase('fin');return;
      }
      raf=requestAnimationFrame(boucle);
    };
    raf=requestAnimationFrame(boucle);
    return ()=>{document.removeEventListener('visibilitychange',reprendre);cancelAnimationFrame(raf);piste.fermer()};
  },[phase]);
  const distance=(saut?PLANCHE:HAIES[moi.haie]??60)-moi.x;
  const signal=!moi.fin && moi.appel<0 && (saut?distance<1.3:moi.haie<HAIES.length && distance<moi.v*.41 && distance>moi.v*.16);
  const mesure=(n:number)=>n<0?dans(['Mordu','Foul']):n.toFixed(2)+(saut?' m':' s');
  const courir=()=>{foulee(moi,temps.current);if(phase==='invite')setPhase('course')};
  const bouton='rounded-2xl bg-[#44edae] text-[#092440] px-5 py-4 font-black active:scale-95 touch-none';
  return <section role="dialog" aria-modal="true" aria-label={dans(['Défi de quartier','Street challenge'])}
    className={'absolute inset-0 z-[90] flex flex-col justify-end text-white select-none '+(phase==='course'?'':'bg-[#081b36]/40')}>
    {phase==='course' && <div className="absolute inset-0">
      <div className="absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] rounded-2xl p-4 bg-[#081b36]/95">
        <div className="flex items-center justify-between font-black"><span>{dans(nomsEpreuves[ep])} · {temps.current.toFixed(1)} s</span>
        <button onClick={quitter} className="text-sm p-2">{dans(['Abandonner','Quit'])}</button></div>
        {[moi,autre].map((c,i)=><div key={i} className="flex gap-2 items-center text-xs font-bold py-1">
          <span className="w-16">{i?v.nom:dans(['Toi','You'])}</span>
          <div className="flex-1 rounded-full bg-white/20 overflow-hidden"><div className={'h-2 '+(i?'bg-amber-400':'bg-emerald-300')} style={{width:Math.min(100,c.x/(saut?37:60)*100)+'%'}}/></div>
          {c.fin?mesure(c.fin):c.x.toFixed(1)+' m'}
        </div>)}
      </div>
    </div>}
    <div className="relative w-full max-w-lg mx-auto p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-[#0b2241] rounded-t-3xl shadow-2xl border-t-4 border-amber-300">
      {phase==='invite' && <>
        <p className="text-amber-300 font-black text-sm">{v.nom} · {dans(['Niv.','Lv.'])} {r.niveau} · {dans(nomsEpreuves[ep])}</p>
        <p className="text-xl font-bold leading-tight my-3">« {dans(r.phrase)} »</p>
        <p className="text-sm mb-4">{instruction}</p>
        <div className="flex gap-4"><button className={bouton+' flex-1'} onClick={courir}>{dans(['Relever le défi','Race'])}</button>
        <button onClick={quitter}>{dans(['Passer','Pass'])}</button></div>
      </>}
      {phase==='course' && <>
        <p className="text-sm mb-3 font-bold">{moi.fin?dans(['Essai terminé','Finished']):saut?dans(['Planche','Board'])+' · '+Math.max(0,distance).toFixed(1)+' m':
          ep==='haies'?dans(['Haies','Hurdles'])+' · '+moi.haie+'/4 · '+moi.fautes+dans([' touchées',' hit']):instruction}</p>
        <div className="flex gap-3">
          <button className={bouton+' flex-1'} onPointerDown={courir} onClick={e=>{if(!e.detail)courir()}}>{dans(['Courir','Run'])}</button>
          {ep!=='sprint' && <button className={'flex-1 rounded-2xl font-black touch-none '+(signal?'bg-amber-300 text-slate-950':'bg-white/20')}
            onPointerDown={()=>impulsion(moi,ep)} onClick={e=>{if(!e.detail)impulsion(moi,ep)}}>{dans(['Sauter','Jump'])}</button>}
        </div>
      </>}
      {phase==='fin' && <>
        <h2 className="text-2xl font-black">{resultat.gagne?dans(['Victoire !','Victory!']):dans(['Défi perdu','Defeat'])}</h2>
        <p className="my-3">{v.nom} · {mesure(autre.fin)}　{dans(['Toi','You'])} · {mesure(moi.fin)}</p>
        <p className="font-bold text-amber-300 mb-4">+{resultat.xp} XP · +{resultat.pop} {dans(['popularité','popularity'])}</p>
      </>}
      {phase==='erreur' && <p className="mb-3">{dans(['La rue n’a pas pu être chargée. Aucun point perdu.','Street unavailable. No points lost.'])}</p>}
      {(phase==='fin'||phase==='erreur') && <button className={bouton+' w-full'} onClick={quitter}>{dans(['Retour en ville','Back to town'])}</button>}
    </div>
  </section>;
}
