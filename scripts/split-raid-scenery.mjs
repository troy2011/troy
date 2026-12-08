// Extract the two registered plates from the approved painting. No resizing,
// generated fill, or redrawing: even the little gunwale overhang is preserved.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const loc = name => fileURLToPath(new URL('../public/assets/tarot-kingdom-table/kraken-raid-v1/'+name, import.meta.url));
const {data:rgb,info:{width:w,height:h,channels}} = await sharp(loc('deck-and-ocean.webp')).removeAlpha().raw().toBuffer({resolveWithObject:true});
if (w!==900 || h!==1350 || channels!==3) throw Error('Check the silhouette against the new source before re-running.');
const n=w*h, seen=new Uint8Array(n), queue=new Int32Array(w*130), band=690*w;
let tail=0,head=0;
for(let x=0;x<w;x++){queue[tail++]=band+x;seen[band+x]=1;}
while(head<tail){
  const i=queue[head++], x=i%w;
  for(const j of [i-w,i+w,x?i-1:-1,x<w-1?i+1:-1]){
    if(j<band||j>=795*w||seen[j])continue;
    // Cool, connected water; tiny, similarly coloured flecks inside the wood
    // must stay in the foreground. Only search the narrow rail/sea boundary.
    if(rgb[3*j+2]-rgb[3*j]>=2){seen[j]=1;queue[tail++]=j;}
  }
}
const a=Buffer.alloc(n*4), b=Buffer.alloc(n*4);
const railTop = Int32Array.from({length:w},(_,x)=>{
  for(let y=690;y<795;y++)if(!seen[y*w+x])return y;
  return 795;
});
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,p=3*i,k=4*i;
  const isDeck=y>=795 || (y>=690&&!seen[i]);
  let coverage=Number(isDeck);
  if(y>=701&&y<794){
    // One-pixel antialias at the original illustration resolution.
    let near=0,total=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const j=(y+dy)*w+Math.max(0,Math.min(w-1,x+dx)), weight=(dx===0?2:1)*(dy===0?2:1);
      near+=weight*Number(!seen[j]);total+=weight;
    }
    coverage=.66*coverage+.34*near/total;
  }
  // A short clean-water bleed is revealed when the foreground deck rolls.
  // Reflect nearby water texture into the hidden strip; do not leave a second
  // stationary rail on the ocean where the animated rail used to sit.
  const edge=railTop[x], sy=isDeck?edge-3-(y-edge):y, q=3*(sy*w+x);
  if(coverage){a[k]=rgb[p];a[k+1]=rgb[p+1];a[k+2]=rgb[p+2];a[k+3]=Math.round(coverage*255);}
  if(!isDeck||y<edge+80){b[k]=rgb[q];b[k+1]=rgb[q+1];b[k+2]=rgb[q+2];b[k+3]=255;}
}
const rgba={raw:{width:w,height:h,channels:4}};
const fmt={quality:93,alphaQuality:100,smartSubsample:true,effort:6};
// Extend the hidden outside edges (12px on each side and at the foot) to
// prevent gaps when the camera observes a small roll. CSS registers the
// original 900x1350 picture at its exact, unchanged position.
await Promise.all([
  sharp(a,rgba).extend({left:12,right:12,top:0,bottom:12,extendWith:'copy'}).webp(fmt).toFile(loc('deck-foreground.webp')),
  sharp(b,rgba).webp(fmt).toFile(loc('ocean-backdrop.webp')),
]);
