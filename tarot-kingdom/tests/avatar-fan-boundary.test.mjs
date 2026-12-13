import test from 'node:test';
import assert from 'node:assert/strict';
import { avatars, opponentFanRightEdge, fitOpponentFanWidth } from '../public/js/kingdomTable/avatarArt.js';
import { HAND_LIMIT } from '../public/js/kingdomTable/rules.js';

const fallback = {2:[.10,66],3:[.06,46],9:[.04,44],12:[.04,40],17:[.06,62],18:[.05,56],20:[.05,62],21:[.04,55]};

function rotate(x,y,angle) {
 const r=angle*Math.PI/180;
 return [x*Math.cos(r)-y*Math.sin(r), x*Math.sin(r)+y*Math.cos(r)];
}

function cardCorners(count, width, angle, angleStep, spacing) {
 return Array.from({length:count},(_,i)=>i-(count-1)/2).flatMap(offset =>
  [-width/2,width/2].flatMap(x=>[-width*1.5,0].map(y=>{
    const [rx,ry]=rotate(x,y,offset*angleStep);
    return rotate(rx+offset*spacing*width,ry,angle)[0];
  })));
}

test('fan fitting returns original width when empty, centered, or already within bounds', () => {
 assert.equal(fitOpponentFanWidth(19.52, 0, 0, 0, 8, .16),19.52);
 assert.equal(fitOpponentFanWidth(19.52,80,HAND_LIMIT,75,8,.16),19.52);
 assert.equal(fitOpponentFanWidth(19.52,45,1,20,8,.16),19.52);
});

test('all 22 avatars preserve their grip and never clip a right-seat fan at phone widths', () => {
 let verified=0;
 for(const viewport of [360,390]) for(const seats of [3,4]) {
  // The two- or three-column felt grid occupies the app width minus 8px padding on both sides.
  const seatWidth=(viewport-16-(seats-2)*6)/(seats-1);
  for(let slot=0;slot<seats-1;slot++) for(const avatar of avatars) for(const count of [1,HAND_LIMIT]){
   const isRight=slot===seats-2;
   const scale=Math.min((slot===1&&!isRight?1.95:1.65)*seatWidth/640,122/560);
   const portraitWidth=640*scale;
   const portraitLeft=8+slot*(seatWidth+6)+seatWidth/2-portraitWidth/2;
   const [xFallback=0,angleFallback]=avatar.redrawn?[]:fallback[avatar.id]??[];
   const grip=portraitLeft+(avatar.x+xFallback)*portraitWidth;
   const angle=angleFallback??avatar.opponentAngle??avatar.angle;
   const angleStep=avatar.fanStep??8, spacing=avatar.spacingRatio??.16;
   const baseWidth=Math.max(12,Math.min(21,portraitWidth*.14))*(avatar.fanScale??1);
   const available=viewport-grip-2;
   const fitted=isRight?fitOpponentFanWidth(baseWidth,available,count,angle,angleStep,spacing):baseWidth;
   const original=Math.max(...cardCorners(count,baseWidth,angle,angleStep,spacing));
   const fittedEdge=Math.max(...cardCorners(count,fitted,angle,angleStep,spacing));
   assert(Math.abs(original/baseWidth-opponentFanRightEdge(count,angle,angleStep,spacing))<1e-9);

   if(fitted<baseWidth){ assert(isRight); assert(original>available); assert(fitted>=12); }
   else assert.equal(fitted,baseWidth);
   if(isRight) assert(fittedEdge+grip<=viewport-2+1e-9,`${avatar.id} / ${count} / ${seats} / ${viewport}`);
   else assert.equal(fittedEdge,original);
   verified++;
  }
 }
 assert.equal(verified,440);
 assert(fitOpponentFanWidth(21, 12, HAND_LIMIT, 70, 8, .16) < 21);

});
