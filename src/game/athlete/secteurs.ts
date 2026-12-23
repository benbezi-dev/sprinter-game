import { pointDuParc } from '../dimensions-amsalem';
import type { P2 } from './plan-ville';
import type { Terrain } from './navigation';

// Repères dans le système métrique du plan de Val-de-Reuil. Les périmètres
// sont des zones de décor, pas des limites administratives.
export const SECTEURS = [
  {nom:'Les Noés', x:444,z:-535,rx:184,rz:175, mur:'#f5eee0',accent:'#aa6e42',toit:'#485765', style:'bois'},
  {nom:'La Trésorerie', x:-186,z:784,rx:210,rz:162,mur:'#f7e5c4',accent:'#687850',toit:'#8d6851',style:'haies'},
  {nom:'Les Coteaux', x:-468,z:156,rx:315,rz:195,mur:'#fffdf7',accent:'#645042',toit:'#566371',style:'pignons'},
  {nom:'Le Cavé', x:-682,z:667,rx:288,rz:300,mur:'#f5e1c9',accent:'#894933',toit:'#9b5039',style:'haies'},
  {nom:'Le Moulin Bachelet', x:292,z:170,rx:102,rz:108,mur:'#eadbc8',accent:'#855741',toit:'#514b47',style:'bois'},
  {nom:'Les Rives de l’Eure', x:590,z:524,rx:167,rz:250,mur:'#faf3e6',accent:'#287878',toit:'#5b6976',style:'rives'},
  {nom:'Le Parc', x:214,z:392,rx:280,rz:255,mur:'#fff3df',accent:'#ba6548',toit:'#485564',style:'balcon'},
  {nom:'Les Sablons', x:-214,z:441,rx:254,rz:157,mur:'#f1e4d7',accent:'#916448',toit:'#777475',style:'pignons'},
  {nom:'Les Chalands', x:83,z:38,rx:100,rz:95,mur:'#fff5e0',accent:'#a24142',toit:'#394356',style:'galerie'},
  {nom:'Germe de ville', x:120,z:-47,rx:390,rz:154,mur:'#fff9e9',accent:'#245e78',toit:'#6d7f8a',style:'balcon'},
  {nom:'Les Lacs', x:22,z:-485,rx:241,rz:245,mur:'#e3eff2',accent:'#31798a',toit:'#53677c',style:'rives'},
  {nom:'Gare et berges', x:836,z:-338,rx:264,rz:275,mur:'#ede6d7',accent:'#245b72',toit:'#56616e',style:'rives'},
];
export function secteur(x:number,z:number){
  return SECTEURS.find(q=>((x-q.x)/q.rx)**2+((z-q.z)/q.rz)**2<1);
}

// Plateaux OSM. Le dessin du sol, les panneaux et les contraintes de marche
// utilisent le même repère. Les cages restent ouvertes de face.
export const RECUL_GRILLE = .88;
export const PLATEAUX=[
  {nom:'Victor Hugo',x:250,z:-613,a:.116,l:23,w:14,teinte:'#348781',raquette:'#df7245'},
  {nom:'Jean Moulin',x:-344.7,z:-465.1,a:.677,l:29,w:16,teinte:'#467091',raquette:'#d98a51'},
  {nom:'Rives',x:520.2,z:502.1,a:1.13,l:19,w:12,teinte:'#ba674d',raquette:'#436288'},
];
export function pointLocal({x,z,a}:{x:number;z:number;a:number},u:number,v:number):P2{
  return [x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
}
export const tennis={x:-1056,z:-115,a:-Math.atan2(90.3,52.5)};
export const sk={...tennis,x:-1078,z:161};
const terrainsSport = [...PLATEAUX, tennis, sk];
// Ne pas planter de mobilier sur les surfaces de sport, même là où l'on marche.
export function surTerrainSport(x:number,z:number){
  for(const p of terrainsSport){
    if(Math.abs(x-p.x)>30||Math.abs(z-p.z)>30)continue;
    const c=Math.cos(p.a),s=Math.sin(p.a);
    const u=(x-p.x)*c-(z-p.z)*s,v=(x-p.x)*s+(z-p.z)*c;
    if(p===sk){
      if((u/16)**2+(v/24)**2<1)return true;
    }else if(p===tennis){
      if(Math.abs(u)<18 && Math.abs(v)<18.3)return true;
    }else {
      const terrain=p as typeof PLATEAUX[number];
      if(Math.abs(u)<terrain.l/2+1.9 && Math.abs(v)<terrain.w/2+1.35)return true;
    }
  }
  return false;
}
export function contraintesSport(terrain:Terrain){
  // La grille a des cases de 1 m. Un petit poteau doit toujours occuper sa case.
  const bloquer=([x,z]:P2)=>terrain.obstacle(Math.round(x),Math.round(z),.45);
  for(const s of [-1,1])for(const [a,n] of [[52.5*s,0],[78+53*s,132]]){
    for(let i=-3.6;i<=3.6;i+=.3)bloquer(pointDuParc(a+s*1.72,n+i));
    for(const t of [-1,1])for(let i=0;i<1.8;i+=.3)bloquer(pointDuParc(a+i*s,n+t*3.66));
  }
  for(const p of PLATEAUX)for(const s of [-1,1]){
    bloquer(pointLocal(p,s*(p.l/2+RECUL_GRILLE),0));
    for(const t of [-1,1]){
      bloquer(pointLocal(p,s*p.l/2,t*1.52));
      for(let v=2;v<p.w/2;v+=.48)bloquer(pointLocal(p,s*(p.l/2+RECUL_GRILLE),v*t));
    }
  }
  // Deux filets, des passages des deux côtés de chaque court.

  for(const s of [-1,1])for(let i=-6.5;i<=6.5;i+=.5)bloquer(pointLocal(tennis,0,s*8.8+i));
  // Les deux plans inclinés du skatepark et la barre centrale.

  for(let i=-5;i<=5;i+=.6) {
    if(Math.abs(i)<3.6)bloquer(pointLocal(sk,0,i));
    for(const s of [-1,1])for(let u=6;u<12.1;u+=.6)bloquer(pointLocal(sk,u*s,i));
  }
}
