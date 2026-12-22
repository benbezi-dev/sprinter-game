const fs = require('fs'), path=require('path'), sharp=require('sharp');
const source=process.argv[2]||'../../Finaliste SprinterGame/Personnalises';
const dest='../Ecussons et dos';
const names=['Jodyteacher','Simi','Andiii','971gee','Mickael-ZEZE','Nazarii','Lab1','Lise'];
const dpiList=[600,300];
sharp.cache(false);
const dirs=['Ecussons 600 ppp','Ecussons 300 ppp','Masques 600 ppp','Masques 300 ppp','Sources SVG','Planches'];
for(const folder of dirs)fs.mkdirSync(path.join(dest,folder),{recursive:true});
// Trame identique au grand dos à 600 ppp et à sa variante 300 ppp.
function screen(img,width,dpi){
 const size=dpi===600?24:12
 const offset=dpi===600?1:.5,offsetY=dpi===600?0:.5
 const thresholds=new Float32Array(size*size)
 const frac=x=>x-Math.floor(x)-.5
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=frac((x+y+offset)/size),v=frac((x-y+offsetY)/size)
  const d=u*u+v*v,h=(.5-Math.abs(u))**2+(.5-Math.abs(v))**2
  thresholds[y*size+x]=d<h?Math.PI*d:1-Math.PI*h
 }
 for(let i=0,p=0;i<img.length;i+=4,p++){
    const a=img[i+3]/255
    if(a===0)continue
    const base=Math.min(img[i],img[i+1],img[i+2])/255
    const light=Math.min(1,Math.max(0,(base-.12)/.83))
    const white=base*(.53+.47*light*light)
    const coverage=a*(1-white)
    if(coverage<=.925) {
      const x=(p%width)%size,y=((p/width)|0)%size
      if(coverage<.085||coverage<thresholds[y*size+x]){
        img.fill(0,i,i+4);continue
      }
      for(let k=i;k<i+3;k++)img[k]=Math.round((img[k]-255*white)/(1-white))
    }
    img[i+3]=255
 }
}
async function render(name){
 const from=name==='Finaliste'?path.join(source,'../DTF/Finaliste-SprinterGame.svg'):path.join(source,name+'.svg');
 const original=fs.readFileSync(from,'utf8');
 const h=name==='Finaliste'?1820:2010;
 const svg=original.replace('300mm','100mm').replace(/height="[0-9.]+mm"/,'height="'+(100*h/1660).toFixed(3)+'mm"')
    .replaceAll('#FFFAED','#FFFFFF')
    .replace('stroke-width="23"','stroke-width="26"');
 fs.writeFileSync(dest+'/Sources SVG/'+name+'.svg',svg);
 for(const dpi of dpiList){
   const width=Math.round(dpi*100/25.4),height=Math.round(width*h/1660);
   const img=await sharp(Buffer.from(svg.replace('100mm',width+'').replace(/height="[0-9.]+mm"/,'height="'+height+'"'))).ensureAlpha().raw().toBuffer();
   screen(img,width,dpi);
   const raw={width,height,channels:4};
   const file=dest+'/Ecussons '+dpi+' ppp/Ecusson-'+name+'.png';
   await sharp(img,{raw}).withMetadata({density:dpi}).png({compressionLevel:4}).toFile(file);
   const mask=Buffer.alloc(width*height);
   for(let i=0;i<mask.length;i++)mask[i]=img[4*i+3];
   await sharp(mask,{raw:{width,height,channels:1}}).toColourspace('b-w').withDensity(dpi).png().toFile(dest+'/Masques '+dpi+' ppp/Masque-'+name+'.png');
 }
 console.log(name)
}
(async()=>{
 for(const item of [...names,'Finaliste'])await render(item);
})()
