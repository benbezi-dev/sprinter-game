const sharp = require("sharp"), fs=require('fs');
const svg=fs.readFileSync('Finaliste-SprinterGame.svg','utf8');
if (/<(?:text|image|script)\b|href=/.test(svg)) throw Error('Ressource inattendue');
const source=Buffer.from(svg.replace('300mm','3543').replace('328.92mm','3885'));
(async()=>{
  const output='Finaliste-SprinterGame-DTF-300ppp.png'
  await sharp(source).withMetadata({density:300}).png({compressionLevel:9}).toFile(output)
  const {width,height,hasAlpha,density}=await sharp(output).metadata();
  const {data}=await sharp(output).extractChannel('alpha').raw().toBuffer({resolveWithObject:true});
  const rect=[width,height,0,0]
  for(let i=0;i<data.length;i++) if(data[i]){
    const x=i%width,y=Math.floor(i/width)
    rect[0]=Math.min(rect[0],x);rect[1]=Math.min(rect[1],y)
    rect[2]=Math.max(rect[2],x);rect[3]=Math.max(rect[3],y)
  }
  console.log({width,height,hasAlpha,density,rect})
  if(rect[0]<1||rect[1]<1||rect[2]>=width-1||rect[3]>=height-1||density!==300) throw Error('Vérifier le fichier')
  await sharp(output).resize(960).flatten({background:'#11141D'}).extend({top:54,left:54,right:54,bottom:54,background:'#11141D'}).png().toFile('../Apercu.png')
})()
