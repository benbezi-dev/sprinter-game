const sharp = require("sharp");
(async()=>{
const {data,info}=await sharp('../Création/Duo.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
for (let i=0;i<data.length;i+=4) {
 if (data[i+3]<136) data.fill(0,i,i+4)
 else data[i+3]=255
}
await sharp(data,{raw:info}).png({palette:true,colours:96,dither:0}).toFile('/private/tmp/sg-duo-trace.png')
})()
