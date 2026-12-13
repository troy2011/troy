const anchors = new Map([
  ['nameless',[0.491,0.0157]],
  ['ranger',[0.385,0.0076]],
  ['mary-celeste',[0.573,0.0074]],
  ['cutty-sark',[0.529,0.0127]],
  ['golden-hind',[0.459,0.0127]],
  ['queen-anne',[0.544,0.0145]],
  ['dutchman',[0.475,0.0145]],
  ['swallow',[0.52,0.0127]],
  ['palatine',[0.509,0.0145]],
  ['bounty',[0.514,0.0113]],
  ['fancy',[0.413,0.0083]],
  ['caleuche',[0.525,0.0145]],
  ['constitution',[0.565,0.0112]],
  ['whydah',[0.433,0.0127]],
  ['beagle',[0.532,0.0154]],
  ['octavius',[0.44,0.0145]],
  ['victoria',[0.474,0.0085]],
  ['satisfaction',[0.409,0.0145]],
  ['deering',[0.25,0.0162]],
  ['naglfar',[0.493,0.0148]],
  ['royal-fortune',[0.518,0.0079]],
  ['oseberg',[0.454,0.0089]],
  ['adventure-galley',[0.481,0.0097]],
  ['galera-real',[0.544,0.0175]],
  ['vasa',[0.53,0.0093]],
  ['pirate-santa-ship',[0.507,0.015]],
]);
const clothRatio=560/1216;
export function shipFlagLayout(id,{width,height,renderedWidth:w,renderedHeight:h,peak,fixed,ranger}){
    const a=anchors.get(id);
    if(!a||w<=0||h<=0||height<58||peak<=0)return null;
    const hoistX=(width-w)/2+w*a[0], hoistY=height-h*(1-a[1]);
    const delta=h*(1-a[1]), factor=id==='nameless'?.30:.24;
    const desired=ranger?.flag.width??Math.max(23,Math.min(58,w*peak*factor));
    // Account for the transparent margin and make room above the highest mast.
    const scale=ranger?.peak??Math.min(peak,(height-6-desired*clothRatio)/delta);
    const clothWidth=Math.min(desired,Math.max(20,scale*w*.36)),clothHeight=clothWidth*clothRatio;
    const localWidth=clothWidth/scale, localHeight=clothHeight/scale;
    const bottomAt=s=>height-(delta-2/scale)*s;
    return {scale,hoistX,hoistY,localWidth,localHeight,
        flagTop:bottomAt(scale)-clothHeight, flagBottom:bottomAt(scale*(fixed?1:.83))};
}
