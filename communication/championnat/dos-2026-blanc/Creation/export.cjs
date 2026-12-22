const sharp=require('sharp'),fs=require('fs'),names=require('./noms.json'),[back,front]=require('./calques.json');
const W=3543,H=Math.round(W*2480/1660),raw={width:W,height:H,channels:4};
const layer=s=>Buffer.from(s.replace('300mm',W+'').replace(/height="[0-9.]*mm"/,'height="'+H+'"'));
const flat='#ffffff';
sharp.cache(false);
(async()=>{
 const common=await sharp(layer(back)).composite([{input:'Base.png',top:581,left:224},{input:layer(front)}]).ensureAlpha().raw().toBuffer()
 const gallery=[]
 for(const k of ['Finaliste',...Object.keys(names)]){
   let pixels=k==='Finaliste'?Buffer.from(common):await sharp(common,{raw}).composite([{input:layer(names[k])}]).raw().toBuffer()
   require('./trame.cjs')(pixels,W); const file='../'+(k==='Finaliste'?'Impression':'Personnalises')+'/Dos-Blanc-'+k+'.png';
   const mask='../Technique/Masque-'+k+'.png';
   const alpha=Buffer.alloc(W*H);
   let count=0,xmin=W,ymin=H,xmax=0,ymax=0
   for(let j=0,i=0;i<pixels.length;i+=4,j++){
     const a=pixels[i+3];
     if(a<64){pixels.fill(0,i,i+4);continue}
     alpha[j]=a;count+=a/255
     const x=j%W,y=(j/W)|0
     xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)
   }
   if(xmin<1||ymin<1||xmax>=W-1||ymax>=H-1)throw Error('Marge '+k);
   await sharp(pixels,{raw}).withMetadata({density:300}).png({compressionLevel:4}).toFile(file);
   await sharp(alpha,{raw:{width:W,height:H,channels:1}}).toColourspace('b-w').withDensity(300).png({compressionLevel:5}).toFile(mask);
   const meta=await sharp(file).metadata()
   if(meta.density!==300||!meta.hasAlpha||meta.width!==W||meta.height!==H)throw Error(k);
   console.log(k,W,H,xmin,ymin,xmax,ymax,(100*count/W/H).toFixed(2))
   let img=sharp(pixels,{raw})
   if(k==='Finaliste'||k==='Andiii')await img.clone().resize(1080).flatten({background:flat}).extend({top:45,left:45,right:45,bottom:45,background:flat}).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('../Apercu-'+k+'.jpg');
   if(k==='Finaliste')await img.clone().extract({left:258,top:1100,width:1181,height:827}).withMetadata({density:300}).png().toFile('../Technique/Essai-10x7cm.png');
   if(k!=='Finaliste'){
      const i=gallery.length;
      gallery.push({input:await img.clone().resize(480).png().toBuffer(),top:45+Math.floor(i/4)*773,left:45+i%4*535})
   }
 }
 await sharp({create:{width:2175,height:1581,channels:3,background:flat}}).composite(gallery).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('../Collection.jpg')
})()
