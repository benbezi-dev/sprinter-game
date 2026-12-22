const sharp = require("sharp"), fs=require('fs');
const dir='../Personnalises/';
(async()=>{
let imgs=[],i=0
for (const name of fs.readdirSync(dir).filter(n=>n.endsWith('.svg')).sort()){
const svg=fs.readFileSync(dir+name,'utf8').replace('300mm','3543').replace('363.25mm','4290')
const output=dir+name.replace('.svg','.png')
await sharp(Buffer.from(svg)).withMetadata({density:300}).png().toFile(output)
const {width,height,density,hasAlpha}=await sharp(output).metadata()
if(width!==3543||height!==4290||density!==300||!hasAlpha)throw Error(name);
console.log(name,width,height,density)
imgs.push({input:await sharp(output).resize(440).png().toBuffer(),left:36+(i%4)*488,top:36+Math.floor(i/4)*595})
i++
}
if(i!==8)throw Error('Effectif inattendu')
await sharp({create:{width:1976,height:1200,channels:3,background:'#11141D'}}).composite(imgs).png().toFile('../Finalistes.png')
await sharp('../Finalistes.png').resize(1100).png().toFile('/private/tmp/sg-finalistes.png')
})()
