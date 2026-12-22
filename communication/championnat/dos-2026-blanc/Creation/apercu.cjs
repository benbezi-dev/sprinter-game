const sharp=require('sharp'),fs=require('fs');
const svg=fs.readFileSync('../Impression/Dos-Blanc-Finaliste.svg','utf8').replace('300mm','1660').replace(/height="[0-9.]*mm"/,'height="2480"');
const names=require('./noms.json');
(async()=>{
let im=await sharp(Buffer.from(svg)).png().toBuffer()
if(process.argv[2]) im=await sharp(im).composite([{input:Buffer.from(names[process.argv[2]].replace('300mm','1660').replace(/height="[0-9.]*mm"/,'height="2480"'))}]).png().toBuffer()
await sharp(im).resize(680).flatten({background:'#ffffff'}).extend({top:20,left:20,right:20,bottom:20,background:'#ffffff'}).toFile('/private/tmp/ep-blanc.png')
})()
