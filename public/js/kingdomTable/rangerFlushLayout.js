// The flag asset is 1216 x 560 visible pixels. The right hoist is fixed to Ranger's mast.
const RANGER_MAST = { x: .385, y: .0076 };
export function layoutRangerFlush({width,height,renderedWidth,renderedHeight,peak}) {
    const minimumTop=Math.max(5,Math.min(12,Math.round(height*.065)));
    const fontSize=Math.max(17,Math.min(29,Math.floor(width*.091),Math.floor(height*.24)));
    const minimumBottom=minimumTop+fontSize+2; // line box plus the painted edge
    const flagAt=(scale)=>{
        const w=Math.max(22,Math.min(58,renderedWidth*scale*.24));
        const h=w*560/1216;
        const mastY=height-renderedHeight*scale*(1-RANGER_MAST.y);
        return {width:w,height:h,left:width/2+renderedWidth*scale*(RANGER_MAST.x-.5)-w,top:mastY-h+2};
    };
    // Usually the original ship scale already fits. Limit it only when a short cut-in needs extra clearance.
    let scale=peak;
    if(flagAt(scale).top<minimumBottom+9){
        let low=0,high=peak;
        for(let i=0;i<16;i++){
            const mid=(low+high)/2;
            if(flagAt(mid).top>=minimumBottom+9)low=mid;else high=mid;
        }
        scale=low;
    }
    const flag=flagAt(scale);
    // Settle the word just above the cloth, not against the top of the screen.
    const top=Math.max(minimumTop,Math.floor(flag.top-fontSize-12));
    return {top,fontSize,titleBottom:top+fontSize+2,peak:scale,flag};
}
