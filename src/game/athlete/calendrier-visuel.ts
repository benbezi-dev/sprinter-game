// Saison sportive du jeu. Rentrée en septembre, douze semaines de salle en hiver.
export const SAISON = 36, SALLE_DEBUT = 12, SALLE_FIN = 24;
export type DateJeu = { semaine:number; jour?:number; heure?:number };
export const nomsSaisons: [string,string][] = [
  ['Automne','Autumn'],['Hiver','Winter'],['Printemps','Spring'],['Été','Summer'],
];
const limites = [0,SALLE_DEBUT,SALLE_FIN,(SALLE_FIN+SAISON)/2,SAISON];
const borne = (v:number)=>Math.min(1,Math.max(0,v));
const lisse = (t:number)=>borne(t)**2*(3-2*borne(t));
const modulo = (x:number,d:number)=>((x%d)+d)%d;
export function calendrier({semaine,jour=0,heure=420}:DateJeu) {
  const semaineAnnee=modulo(semaine-1+jour/7+heure/10080,SAISON);
  const index=limites.findIndex(s=>s>semaineAnnee)-1;
  const poids=[0,0,0,0];
  // Deux semaines de transition à cheval sur chaque frontière.
  const debut=semaineAnnee-limites[index], fin=limites[index+1]-semaineAnnee;
  poids[(index+3)%4]=1-lisse((debut+1)/2);
  poids[(index+1)%4]=lisse((1-fin)/2);
  poids[index]=1-poids[(index+3)%4]-poids[(index+1)%4];
  return {index,poids,minute:modulo(heure,1440)};
}
export type Instant = ReturnType<typeof calendrier>;

export function lumiere({poids,minute}:Instant) {
  const [automne,hiver,printemps,ete]=poids;
  const midi=13*60+20*(printemps+ete);
  const demiJour=60*(5.45*automne+4.25*hiver+6.85*printemps+7.97*ete);
  const phase=(minute-midi)/demiJour;
  const distance=demiJour-Math.abs(minute-midi);
  const jour=lisse((distance+50)/110);
  const dore=lisse((distance+65)/65)*(1-lisse(distance/112));
  const elevation=Math.max(0,Math.cos(Math.PI*.5*Math.min(1,Math.abs(phase))));
  const haut=elevation*(1.16+.2*ete-.58*hiver);
  // Azimut continu, même à minuit. Arc Est -> Sud -> Ouest.
  const azimut=(minute-midi)*Math.PI/720;
  const x=Math.sin(azimut), z=Math.cos(azimut);
  const nuit=1-jour;
  const moment=jour<.24?3:phase<-.35?0:phase<.35?1:2;
  return {jour,dore,nuit,haut,x,z,moment,lever:midi-demiJour,coucher:midi+demiJour};
}
export const moments:[string,string][]=[['Matin','Morning'],['Midi','Midday'],['Soir','Evening'],['Nuit','Night']];

// Échantillonné à chaque image. Un saut de semaine ne rejoue pas sept nuits
// en accéléré. Les minutes ordinaires se fondent les unes dans les autres.
export class HorlogeVisuelle {
  private cible?:Instant;
  private source?:Instant;
  private duree=0;
  private ecoule=0;
  private delta=0;
  private valeur?:Instant;
  viser(date:DateJeu) {
    const cible=calendrier(date), courant=this.valeur;
    if(!courant){this.valeur=this.cible=cible;return;}
    if(this.cible && cible.minute===this.cible.minute && cible.poids.every((v,i)=>v===this.cible!.poids[i]))return;
    // L'horloge de jeu continue durant un fondu après le sommeil. Intégrer
    // ces petites avances à la cible sans relancer le fondu à chaque seconde.
    if(this.source && this.cible && this.duree>1) {
      const pas=modulo(cible.minute-this.cible.minute,1440);
      if(pas<=12 && cible.poids.every((v,i)=>Math.abs(v-this.cible!.poids[i])<.01)) {
        this.delta+=pas;
        this.cible=cible;
        return;
      }
    }
    this.source=courant;
    this.cible=cible;
    this.delta=modulo(cible.minute-courant.minute,1440);
    // Garder le sens du temps après le sommeil, y compris les longues nuits.
    if(this.delta>1380)this.delta-=1440;
    const amplitude=Math.max(...cible.poids.map((v,i)=>Math.abs(v-courant.poids[i])));
    this.duree=Math.max(1,Math.min(3,Math.abs(this.delta)/120),amplitude*4);
    this.ecoule=0;
  }
  avancer(dt:number) {
    if(!this.source || !this.cible)return this.valeur;
    this.ecoule+=Math.max(0,dt);
    if(this.ecoule>=this.duree) {
      this.source=undefined;
      return this.valeur=this.cible;
    }
    const a=this.source,b=this.cible;
    const t=this.duree<=1?this.ecoule/this.duree:lisse(this.ecoule/this.duree);
    return this.valeur={index:b.index,minute:modulo(a.minute+this.delta*t,1440),
      poids:a.poids.map((v,i)=>v+(b.poids[i]-v)*t)};
  }
}
