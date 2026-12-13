import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutRangerFlush } from '../public/js/kingdomTable/rangerFlushLayout.js';
import { shipPeakScale } from '../public/js/kingdomTable/shipScale.js';
test('the Ranger flush title always clears the mast flag without enlarging the ship',()=>{
 for(const width of [180,288,304,374,420]) for(const height of [58,110,150,208,238]){
  const ratio=1335/1178,renderedWidth=Math.min(width,height*ratio),renderedHeight=renderedWidth/ratio;
  const sizes={width,height,renderedWidth,renderedHeight}, peak=shipPeakScale('ranger',sizes);
  const layout=layoutRangerFlush({...sizes,peak});
  assert.ok(layout.flag.top>=layout.titleBottom+6-0.001);
  assert.ok(layout.peak<=peak&&layout.peak>0);
  assert.ok(layout.flag.top-layout.titleBottom<13);
  assert.ok(layout.flag.left>=0&&layout.fontSize>=17);
  // Do not alter the normal-sized Ranger when the original stage has room.
  if(height===208&&width===304)assert.equal(layout.peak,peak);
 }
});
