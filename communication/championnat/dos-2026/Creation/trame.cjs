const sharp = require('sharp')
;(async()=>{
 const w=3096,h=4128;
 const raw={width:w,height:h,channels:4}
 const img=await sharp('Stade.png').resize(w,h,{kernel:'lanczos3'}).sharpen({sigma:1.55,m1:1,m2:1.25}).raw().toBuffer()
 const clamp=x=>Math.min(1,Math.max(0,x))
 const pitch=6*Math.SQRT2
 const frac=x=>x-Math.floor(x)-.5
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=4*(y*w+x)
    const a=img[i+3]/255
    if(a===0)continue
    const u=x/w,v=y/h
    let l=(.24*img[i]+.65*img[i+1]+.11*img[i+2])/255
    const edge=clamp(1.3-Math.min(u,1-u)*7)
    const fade=clamp((v-.855)/.135)
    const protect=clamp((.36-v)*42)+clamp((.60-v)*45)*clamp((v-.47)*45)*clamp((.76-Math.abs(u-.5)*3)*12)
    const ink=a*(1-(1-protect)*clamp((.36-l)/.31)*(.41+.36*edge))*(1-.45*fade)
    const px=frac((x+y)/(pitch*Math.SQRT2)),py=frac((x-y)/(pitch*Math.SQRT2))
    const d=Math.hypot(px,py)
    const d2=Math.hypot(.5-Math.abs(px),.5-Math.abs(py))
    let dot=ink<.5?Math.sqrt(ink/Math.PI)-d:d2-Math.sqrt((1-ink)/Math.PI)
    img[i+3]=ink<.09?0:ink>.93?255:Math.round(255*clamp(.5+dot*pitch))
 }
 await sharp(img,{raw}).png().toFile('Trame.png')
})()
