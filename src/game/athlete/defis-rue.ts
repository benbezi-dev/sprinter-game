import type { VoisinId } from './quartier';
import { jourDe, type Athlete } from './regles';
import { niveauXpDe, xpDe } from './vie';

export type Discipline = 'sprint'|'haies'|'longueur';
type Texte=[string,string];
type Profil=[Discipline,number,string,string];

// Un style, une spécialité et une difficulté de départ propres à chaque voisin.
const profils:Record<VoisinId,Profil>={
  salome:['longueur',4,'J’ai laissé un marque-page dans le sable. Essaie de le dépasser.','I left a bookmark in the sand. Try to get past it.'],
  sami:['sprint',5,'Je sors deux cents pains avant ton réveil. Là, je suis déjà chaud.','I bake two hundred loaves before you wake up. I’m already warm.'],
  lucie:['haies',1,'Leçon du jour. Regarde la haie suivante, pas tes chaussures.','Today’s lesson. Eyes on the next hurdle, not your shoes.'],
  luis:['sprint',3,'Prochain arrêt, la ligne. Je te garde une place derrière moi.','Next stop, the finish line. I saved you a seat behind me.'],
  amel:['haies',6,'Ton pouls monte déjà ? On n’a même pas passé la première.','Pulse racing already? We haven’t even cleared the first one.'],
  nino:['sprint',2,'Si je gagne, tu dis à toute ma classe que je t’ai battu !','If I win, tell my whole class I beat you!'],
  noa:['longueur',7,'Tu vois la marque tout au fond ? C’était mon échauffement.','See that mark way back there? That was my warm-up.'],
  marc:['sprint',1,'J’ai passé ma vie à donner le départ. À toi de me suivre.','I spent my life waving trains off. Now try to catch me.'],
  may:['haies',7,'J’ai calculé ta trajectoire. Tu vas adorer la deuxième haie.','I worked out your trajectory. You’ll love hurdle two.'],
  paul:['longueur',3,'Il me reste une minute de pause. Ça suffit pour te mettre un mètre.','One minute left on my break. Enough to beat you by a metre.'],
  zoe:['sprint',8,'Mon dernier chrono ? Tu le liras dans mon dos.','My last time? You can read it on my back.'],
  bilal:['longueur',5,'Le sable est ratissé. Fais-moi regretter de l’avoir fait.','I just raked the sand. Make me regret it.'],
  anne:['sprint',4,'Je te fais un bouquet si tu me rattrapes. Tu les aimes comment, tes fleurs ?','Catch me and I’ll make you a bouquet. What flowers do you like?'],
  theo:['haies',8,'Tu peux copier mon rythme. Si tu arrives à le suivre.','You can copy my rhythm. If you can keep up.'],
};

export const nomsEpreuves:Record<Discipline,Texte>={
  sprint:['60 m','60 m'],haies:['60 m haies','60 m hurdles'],longueur:['Saut en longueur','Long jump'],
};
export function adversaire(a:Athlete,id:VoisinId) {
  const [discipline,base,fr,en]=profils[id];
  const niveau=base+Math.floor(niveauXpDe(xpDe(a))/2);
  return {id,discipline,niveau,phrase:[fr,en] as Texte};
}
export type Rival=ReturnType<typeof adversaire>;
export function dejaCouru(a:Athlete,id:VoisinId) {
  const d=a.defisRue;
  return !!d && d.jour===a.semaine*7+jourDe(a) && (d.adversaires.includes(id) || d.adversaires.length>=3);
}
export function recompense(a:Athlete,r:Rival,gagne:boolean) {
  if(dejaCouru(a,r.id))return {xp:0,pop:0};
  const jour=a.semaine*7+jourDe(a);
  if(a.defisRue?.jour!==jour)a.defisRue={jour,adversaires:[]};
  a.defisRue.adversaires.push(r.id);
  const xp=gagne?4+Math.floor(r.niveau/3):1, pop=gagne?1:0;
  a.xpDefis=(a.xpDefis??0)+xp;
  a.reputation+=pop;
  return {xp,pop};
}

export const HAIES=[12,24,36,48];
export const PLANCHE=30;
export type Coureur=ReturnType<typeof coureur>;
export function coureur() {
  return {x:0,v:0,elan:0,dernier:-1,fin:0,appel:-1,vol:0,portee:0,haie:0,fautes:0,chutes:[] as number[]};
}
export function foulee(c:Coureur,t:number) {
  if(c.fin || c.appel>=0 || t-c.dernier<.16)return;
  c.elan=Math.min(1,c.elan+.22);
  c.dernier=t;
}
export function impulsion(c:Coureur,ep:Discipline) {
  if(c.fin || c.appel>=0 || ep==='sprint' || c.v<1)return;
  c.appel=c.x;
  c.vol=ep==='haies' ? .58:.78;
  c.portee=c.v*c.vol;
}
export function avancerDefi(c:Coureur,ep:Discipline,t:number,dt:number,vmax:number) {
  if(c.fin)return;
  const saut=ep==='longueur';
  if(c.appel<0) {
    c.elan=Math.max(0,c.elan-dt*.55);
    const cible=vmax*(.65+.35*c.elan);
    c.v+=(cible-c.v)*(1-Math.exp(-dt*2));
  }
  c.x+=dt*c.v;
  if(ep==='haies' && c.haie<HAIES.length && c.x>=HAIES[c.haie]){
    c.haie++;
    if(hauteur(c,ep)<.54){c.v*=.48;c.elan*=.42;c.fautes++;c.chutes.push(c.haie-1)}
  }
  if(c.appel>=0 && c.x>=c.appel+c.portee){
    if(saut){
      c.x=c.appel+c.portee;
      c.fin=c.x>PLANCHE ? c.x-PLANCHE : -1;
      if(c.fin<0)c.fautes++;
    }else c.appel=-1;
  }
  if(saut && c.appel<0 && c.x>=PLANCHE){c.fautes++;c.fin=-1}
  if(!saut && c.x>=60){c.fin=t-(c.x-60)/c.v;c.x=60}
}
export function hauteur(c:Coureur,ep:Discipline) {
  if(c.appel<0 || c.portee<=0)return 0;
  const f=Math.min(1,(c.x-c.appel)/c.portee);
  return (ep==='haies'?3.4:3)*f*(1-f);
}
export function piloterRival(c:Coureur,r:Rival,t:number,dt:number) {
  const v=5.1+r.niveau*.52;
  c.elan=1;
  if(r.discipline==='haies' && HAIES[c.haie]-c.x<c.v*.29)impulsion(c,'haies');
  if(r.discipline==='longueur' && PLANCHE-c.x<.18+Math.max(0,8-r.niveau)*.09)impulsion(c,'longueur');
  avancerDefi(c,r.discipline,t,dt,v);
}
