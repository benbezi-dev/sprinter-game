const sharp = require('sharp')
// Support blanc. La couleur des points compense le blanc fourni par le tissu.
// À 45°, un motif de 12 x 12 px contient deux centres, soit 35,36 lpi à 300 ppp.
const pitch=6*Math.SQRT2
const cells=new Float32Array(144)
const clamp=x=>Math.min(1,Math.max(0,x))
const frac=x=>x-Math.floor(x)-.5
for (let y=0;y<12;y++)for(let x=0;x<12;x++){
  const u=frac((x+y+.5)/12),v=frac((x-y+.5)/12)
  const d=Math.hypot(u,v)
  const h=Math.hypot(.5-Math.abs(u),.5-Math.abs(v))
  cells[12*y+x]=d<h?Math.PI*d*d:1-Math.PI*h*h
}
function whiteScreen(img,width,ox=0,oy=0) {
  for(let i=0,p=0;i<img.length;i+=4,p++){
    const a=img[i+3]/255
    if(a===0)continue
    const base=Math.min(img[i],img[i+1],img[i+2])/255
    const light=clamp((base-.12)/.83)
    const white=base*(.53+.47*light*light)
    const coverage=a*(1-white)
    if(coverage<.085){img.fill(0,i,i+4);continue}
    const x=(p%width+ox)%12,y=(((p/width)|0)+oy)%12
    if(coverage<=.925 && coverage<cells[y*12+x]){img.fill(0,i,i+4);continue}
    if(coverage<=.925){
      for(let k=i;k<i+3;k++)img[k]=Math.round((img[k]-255*white)/(1-white))
    }
    img[i+3]=255
  }
  return img
}
module.exports=whiteScreen
if(require.main===module)(async()=>{
  const width=3096,height=4128,raw={width,height,channels:4}
  const pixels=await sharp('Stade.png').resize(width,height,{kernel:'lanczos3'}).sharpen({sigma:1.55,m1:1,m2:1.25}).raw().toBuffer()
  await sharp(pixels,{raw}).png().toFile('Base.png')
  await sharp(whiteScreen(pixels,width,224,581),{raw}).png().toFile('Trame.png')
})()
