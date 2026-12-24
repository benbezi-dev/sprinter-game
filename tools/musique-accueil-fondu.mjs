// LE PASSAGE D'UNE MUSIQUE D'ACCUEIL A L'AUTRE, MESURE HORS DU NAVIGATEUR (src/game/fondu-musical.ts, 24/12).
//   node tools/musique-accueil-fondu.mjs [--ecoute dossier]     (ffmpeg requis)
// Les douze passages, a plusieurs endroits de l'air : temps tenus, volume tenu, aucune cassure. --ecoute ecrit des extraits.
import { execFileSync } from 'child_process'; import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { fonduMusical, MARGE_EXTRAIT } from '../src/game/fondu-musical.ts';
const SR=48000, N=4, T=JSON.parse(readFileSync(new URL('../src/game/musique-accueil.json',import.meta.url))), J=Object.keys(T);
const S={}; for(const j of J){ const b=execFileSync('ffmpeg',['-v','error','-i',new URL(`../src/assets/accueil/${j}.mp3`,import.meta.url).pathname,'-f','f32le','-ar',''+SR,'-ac','2','-'],{maxBuffer:1e9}); const f=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)); S[j]=[0,1].map(v=>Float32Array.from({length:f.length/2},(_,i)=>f[2*i+v])); }
const instant=(m,k)=>{const {temps,duree}=T[m],q=Math.floor(k/temps.length);return q*duree+temps[k-q*temps.length]};
const lire=(m,s,long)=>S[m].map(v=>{const L=Math.round(T[m].duree*SR),d=Math.round(T[m].marge*SR),o=Math.round(s*SR),y=new Float32Array(long);for(let i=0;i<long;i++)y[i]=v[d+(((o+i)%L)+L)%L];return y});
const extraire=(m,k)=>{const s=instant(m,k),temps=Array.from({length:N+1},(_,i)=>instant(m,k+i)-s),origine=Math.round(MARGE_EXTRAIT*SR);return {voies:lire(m,s-MARGE_EXTRAIT,origine*2+Math.ceil(temps[N]*SR)),origine,temps}};
const memeEndroit=(m,k)=>{const s=Math.floor(k/32)%3;return (T[m].air.includes(s)?s:T[m].air[0])*32+k%32};
const muet=e=>({...e,voies:e.voies.map(v=>new Float32Array(v.length))});
const H=48, attaques=v=>{const n=Math.floor(v.length/H),e=new Float32Array(n);let p=0;for(let i=0;i<n;i++){let s=0;for(let j=0;j<H;j++){const d=v[i*H+j]-(v[i*H+j-1]||0);s+=d*d}const l=Math.log(Math.sqrt(s/H)+1e-3);e[i]=i?Math.max(0,l-p):0;p=l}return e};
const eff=(v,a,b)=>{let s=0;a=Math.max(0,Math.round(a));b=Math.min(v.length,Math.round(b));for(let i=a;i<b;i++)s+=v[i]*v[i];return Math.sqrt(s/(b-a))}, saut=(v,a,b)=>{let m=0;for(let i=Math.max(1,a);i<b;i++)m=Math.max(m,Math.abs(v[i]-v[i-1]));return m};
let rates=0; console.log('passage               decalage A|B au pire (ms)   volume (dB) mini|maxi   saut/original   calcul (ms)');
for(const a of J) for(const b of J) if(a!==b){
  let dA=0,dB=0,vmin=99,vmax=-99,sj=0,ms=0;
  for(let k=0;k<96;k+=5){ const kb=memeEndroit(b,k), ea=extraire(a,k), eb=extraire(b,kb), t0=performance.now(), r=fonduMusical(ea,eb,SR); ms=Math.max(ms,performance.now()-t0);
    const fin=Math.round(r.duree*SR), sortie=[0]; for(let i=0;i<N;i++){const x=ea.temps[i+1]-ea.temps[i],y=eb.temps[i+1]-eb.temps[i];sortie.push(sortie[i]+(x+(y-x)*(i+.5)/N)*SR)}
    // chaque morceau seul : ses attaques, contre celles de l'original etire a la main
    for(const [e,seul] of [[ea,fonduMusical(ea,muet(eb),SR)],[eb,fonduMusical(muet(ea),eb,SR)]]){ const y=attaques(seul.voies[0]), o=attaques(e.voies[0]), ref=new Float32Array(y.length); for(let i=0;i<ref.length;i++){let q=0;while(q<N-1&&i*H>=sortie[q+1])q++;const u=(i*H-sortie[q])/(sortie[q+1]-sortie[q]),p=(e.origine+(e.temps[q]+(e.temps[q+1]-e.temps[q])*u)*SR)/H;ref[i]=o[Math.round(p)]||0}
      let m=-1,l=0;for(let d=-25;d<=25;d++){let c=0;for(let i=30;i<y.length-30;i++){let z=0;for(let w=-2;w<=2;w++)z+=ref[i+w];c+=y[i+d]*z}if(c>m){m=c;l=d}} if(e===ea)dA=Math.abs(l)>Math.abs(dA)?l:dA;else dB=Math.abs(l)>Math.abs(dB)?l:dB; }
    // le volume de chaque temps, contre celui des deux originaux doses de la meme facon
    for(let q=0;q<N;q++){const x=(q+.5)/N*Math.PI/2,ra=eff(ea.voies[0],ea.origine+ea.temps[q]*SR,ea.origine+ea.temps[q+1]*SR),rb=eff(eb.voies[0],eb.origine+eb.temps[q]*SR,eb.origine+eb.temps[q+1]*SR),d=20*Math.log10(eff(r.voies[0],sortie[q],sortie[q+1])/Math.hypot(ra*Math.cos(x),rb*Math.sin(x)));vmin=Math.min(vmin,d);vmax=Math.max(vmax,d)}
    sj=Math.max(sj,saut(r.voies[0],0,fin)/Math.max(saut(ea.voies[0],0,ea.voies[0].length),saut(eb.voies[0],0,eb.voies[0].length))); }
  const ok=Math.abs(dA)<=6&&Math.abs(dB)<=6&&vmin>-3&&vmax<3&&sj<1.6; if(!ok)rates++;
  console.log(`${ok?'ok  ':'RATE'} ${(a+' -> '+b).padEnd(22)} ${(dA+' | '+dB).padEnd(24)} ${(vmin.toFixed(1)+' | '+vmax.toFixed(1)).padEnd(22)} ${sj.toFixed(2).padEnd(14)} ${ms.toFixed(0)}`);
}
if(process.argv.includes('--ecoute')){ const D=process.argv[process.argv.indexOf('--ecoute')+1]; mkdirSync(D,{recursive:true});
  const suite=(chemin)=>{ let k=chemin[0][1], m=chemin[0][0], bouts=[]; for(let i=0;i<chemin.length;i++){ const n=chemin[i][2], s=instant(m,k); bouts.push(lire(m,s,Math.round((instant(m,k+n)-s)*SR))); k+=n; const suiv=chemin[i+1]; if(suiv){const kb=memeEndroit(suiv[0],k%96), r=fonduMusical(extraire(m,k%96),extraire(suiv[0],kb),SR), f=Math.round(r.duree*SR); bouts.push(r.voies.map(v=>v.subarray(0,f))); m=suiv[0]; k=kb+N;} } return [0,1].map(v=>{const y=new Float32Array(bouts.reduce((q,b)=>q+b[v].length,0));let p=0;for(const b of bouts){y.set(b[v],p);p+=b[v].length}return y}) };
  const ecrire=(nom,v)=>{const b=Buffer.alloc(v[0].length*8);for(let i=0;i<v[0].length;i++){b.writeFloatLE(v[0][i],i*8);b.writeFloatLE(v[1][i],i*8+4)}execFileSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',''+SR,'-ac','2','-i','-','-b:a','192k',`${D}/${nom}.mp3`],{input:b})};
  ecrire('passages-tous-les-jeux',suite([['sprinter',0,12],['hurdlers',0,12],['sprinter',0,12],['jumper',0,12],['sprinter',0,12],['thrower',0,12],['sprinter',0,12]])); console.log('ecrit dans',D); }
console.log(rates?`${rates} RATE(S)`:'Tout passe.'); process.exit(rates?1:0);
