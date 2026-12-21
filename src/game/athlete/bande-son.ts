import { useEffect, useRef } from 'react';
import { SprinterApp } from '@/game/engine';
import { useSourdineMusique } from '@/game/sourdine-musique';
import type { Lieu, VueVille } from './ville';

type Theme = 'ville'|'gare'|'maison'|'nuit'|'culture'|'eau'|'foret'|'stade'|'salle'|'terrain'|'defi';
const zones: [Theme,Lieu[],number][] = [
  ['salle',['owens','gymnique','gymparc','fitness','lagrange','allais'],42],
  ['stade',['stade','club_quartier','club_horizon'],135],
  ['terrain',['football','stabilise','city','bicross','tennis','skate','jardin','plaine'],74],
  ['eau',['piscine','kayak','ile','deuxRives','graviere','loisirs'],155],
  ['culture',['arsenal','cinema','mediatheque','conservatoire','atelier','mairie','mja','factorie'],155],
  ['gare',['gare','travail'],260],
  ['foret',['cote','sentiers','parc','voieVerte'],310],
  ['maison',['maison','parents','babysitting'],115],
  ['ville',['marche','lycee','college','boutique'],195],
];

export function quartierSonore(v:VueVille, nuit:boolean, interieur:Lieu|null, lieu:Lieu|null):Theme {
  if(interieur==='maison' || interieur==='parents')return 'maison';
  if(interieur && interieur!=='stade')return 'salle';
  let zone:Theme='ville', meilleur=1;
  for(const [theme,points,rayon] of zones) {
    for(const l of points) {
      if(l===lieu || l===interieur)return theme;
      if(!v.porte(l))continue;
      const d=v.distance(l)/rayon;
      if(d<meilleur){meilleur=d;zone=theme}
    }
  }
  return zone==='ville' && nuit ? 'nuit' : zone;
}

// Une seule piste en régime normal. Les zones de carte doivent être stables
// pendant 1,2 s avant un fondu, même en cas de demi-tour sur une frontière.
export function useBandeSon(ville:{current:VueVille|null}, pret:boolean, nuit:boolean,
  interieur:Lieu|null, lieu:Lieu|null, defi:boolean, seance:Theme|null) {
  const etat=useRef({nuit,interieur,lieu,defi,seance});
  etat.current={nuit,interieur,lieu,defi,seance};
  useSourdineMusique(pret);
  useEffect(()=>{
    if(!pret)return;
    const A=(SprinterApp as any).Audio_;
    let active:Theme|undefined, candidate:Theme|undefined, depuis=0;
    let son:HTMLAudioElement|undefined, ancien:HTMLAudioElement|undefined, fondu=0;
    const liberer=(p?:HTMLAudioElement)=>{if(p){p.pause();p.removeAttribute('src');p.load()}};
    const jouer=()=>{
      if(!A?.on || document.hidden)return;
      if(son?.paused)void son.play().catch(()=>{});
    };
    const regler=()=>{
      const v=ville.current;
      if(!v)return;
      if(!A?.on || document.hidden){son?.pause();ancien?.pause();return}
      const e=etat.current;
      const suivant=e.defi?'defi':e.seance??quartierSonore(v,e.nuit,e.interieur,e.lieu);
      if(candidate!==suivant){candidate=suivant;depuis=performance.now()}
      if(active===suivant){jouer();return}
      if(active && !e.interieur && !e.lieu && !e.defi && active!=='defi' && performance.now()-depuis<1200)return;
      active=suivant;
      clearInterval(fondu);
      liberer(ancien);
      ancien=son;
      son=new Audio(import.meta.env.BASE_URL+'athlete/musiques/'+suivant+'.mp3');
      son.loop=true;
      son.volume=0;
      jouer();
      const depart=ancien?.volume??0;
      let pas=0;
      fondu=window.setInterval(()=>{
        const k=++pas/16;
        if(son)son.volume=k*.32;
        if(ancien)ancien.volume=depart*(1-k);
        if(k>=1){clearInterval(fondu);liberer(ancien);ancien=undefined}
      },50);
    };
    regler();
    const timer=setInterval(regler,300);
    document.addEventListener('visibilitychange',regler);
    window.addEventListener('pointerdown',jouer);
    window.addEventListener('keydown',jouer);
    return ()=>{
      clearInterval(timer);clearInterval(fondu);liberer(son);liberer(ancien);
      document.removeEventListener('visibilitychange',regler);
      window.removeEventListener('pointerdown',jouer);
      window.removeEventListener('keydown',jouer);
    };
  },[ville,pret]);
}
