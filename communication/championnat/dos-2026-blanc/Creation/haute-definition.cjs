// Recomposition à 600 ppp, à partir de la scène originale et des calques vectoriels.
const sharp=require('sharp'),fs=require('fs'),names=require('./noms.json'),[back,front]=require('./calques.json');
const W=7087,H=Math.round(W*2480/1660),dir='/private/tmp/sg-dtf-600';
fs.mkdirSync(dir,{recursive:true});
const layer=s=>Buffer.from(s.replace('300mm',W+'').replace(/height="[0-9.]*mm"/,'height="'+H+'"'));
sharp.cache(false);
sharp.concurrency(3);
const size=24;
const thresholds=new Float32Array(size*size)
const frac=x=>x-Math.floor(x)-.5
// Deux cellules à 45° par carré de 24 px. Même fréquence physique à 600 ppp.
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=frac((x+y+1)/size),v=frac((x-y)/size)
  const d=u*u+v*v,h=(.5-Math.abs(u))**2+(.5-Math.abs(v))**2
  thresholds[y*size+x]=d<h?Math.PI*d:1-Math.PI*h
}
function trame(img,y0) {
  for(let i=0,p=0;i<img.length;i+=4,p++){
    const a=img[i+3]/255
    if(a===0)continue
    const base=Math.min(img[i],img[i+1],img[i+2])/255
    const light=Math.min(1,Math.max(0,(base-.12)/.83))
    const white=base*(.53+.47*light*light)
    const coverage=a*(1-white)
    if(coverage<=.925) {
      const x=(p%W)%size,y=(((p/W)|0)+y0)%size
      if(coverage<.085||coverage<thresholds[y*size+x]){
        img.fill(0,i,i+4);continue
      }
      for(let k=i;k<i+3;k++)img[k]=Math.round((img[k]-255*white)/(1-white))
    }
    img[i+3]=255
  }
  return img
}
;(async()=>{
 const artW=Math.round(W*1450/1660),artH=Math.round(artW*4/3);
 const art=await sharp('Stade.png').resize(artW,artH,{kernel:'lanczos3'}).sharpen({sigma:3.1,m1:1,m2:1.25}).ensureAlpha().raw().toBuffer()
 const raw={width:W,height:H,channels:4}
 const common=await sharp(layer(back)).composite([{input:art,raw:{width:artW,height:artH,channels:4},left:Math.round((W-artW)/2),top:Math.round(W*272/1660)},{input:layer(front)}]).ensureAlpha().raw().toBuffer()
 const y0=4080,y1=5424,band={width:W,height:y1-y0,channels:4};
 const base=Buffer.from(common.subarray(W*y0*4,W*y1*4))
 trame(common,0)
 fs.writeFileSync(dir+'/master.rgba',common)
 fs.writeFileSync(dir+'/coords.json',JSON.stringify({W,H,y0,y1}))
 for(const [name,svg] of Object.entries(names)){
   const txt=await sharp(layer(svg)).extract({left:0,top:y0,width:W,height:y1-y0}).png().toBuffer()
   const row=await sharp(base,{raw:band}).composite([{input:txt}]).raw().toBuffer()
   trame(row,y0)
   fs.writeFileSync(dir+'/'+name+'.rgba',row)
   if(name==='Andiii'){
     const full=Buffer.from(common)
     row.copy(full,W*y0*4)
     await sharp(full,{raw}).resize(1080).flatten({background:'white'}).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('../Haute definition/Apercu-Andiii.jpg')
     await sharp(full,{raw}).extract({left:965,top:2180,width:2362,height:1654}).withMetadata({density:600}).png().toFile('../Haute definition/Essai-10x7cm-600ppp.png')
   }
   console.log(name,W,H)
 }
})()
