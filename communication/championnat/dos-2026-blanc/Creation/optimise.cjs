const sharp=require("sharp");
(async()=>{
 await sharp("Trame.png").png({palette:true,colours:256,dither:0,effort:5}).toFile("Trame-SVG.png");
})()
sharp('Stade.png').extractChannel('alpha').negate().toColourspace('b-w').png().toFile('Reserve.png');
