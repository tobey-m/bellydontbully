// Build-time only; Next.js includes sharp as an optional image dependency.
const sharp = require('sharp');
const fs = require('node:fs/promises');
async function main(){
 await fs.mkdir('public/icons',{recursive:true});
 const src='public/brand/belly-original.webp';
 const {width,height}=await sharp(src).metadata();
 if(width!==216||height!==216)throw new Error('Unexpected mascot sprite dimensions');
 const mascot=await sharp(src).extract({left:0,top:0,width:72,height:72}).trim().png().toBuffer();
 for(const [path,size,scale] of [['public/icons/icon-192.png',192,.83],['public/icons/icon-512.png',512,.83],['public/icons/icon-maskable-512.png',512,.65],['app/apple-icon.png',180,.83]]){
  const inner=Math.round(size*scale);
  const art=await sharp(mascot).resize(inner,inner,{fit:'contain',background:'#00000000'}).png().toBuffer();
  await sharp({create:{width:size,height:size,channels:4,background:'#FAFAF8'}}).composite([{input:art,gravity:'centre'}]).png().toFile(path);
 }
}
main().catch(error=>{console.error(error);process.exit(1)});
