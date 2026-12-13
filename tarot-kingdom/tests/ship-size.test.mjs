import test from 'node:test';
import assert from 'node:assert/strict';
import {shipStock} from '../public/js/kingdomTable/roleShip.js';
import {shipPeakScale,shipSizeFactor} from '../public/js/kingdomTable/shipScale.js';
test('the starter is the smallest and the Oseberg sits between it and the ordinary hull size floor',()=>{
  for (const {id} of shipStock()) if(id!=='nameless'&&id!=='oseberg')assert.ok(shipSizeFactor(id)>=.69 && shipSizeFactor(id)<=1,id);
  assert.equal(shipSizeFactor('nameless'),.52);
  assert.ok(shipSizeFactor('cutty-sark')>shipSizeFactor('constitution'));
  assert.ok(shipSizeFactor('constitution')>shipSizeFactor('mary-celeste'));
  assert.equal(shipSizeFactor('victoria'),.69);
  assert.ok(shipSizeFactor('dutchman')>shipSizeFactor('ranger'));
  const bySize=['nameless','oseberg','victoria','adventure-galley','vasa','galera-real','constitution'].map(shipSizeFactor);
  assert.ok(bySize.slice(1).every((factor,i)=>factor>bySize[i]));
});
test('the ship fits the effect band and a wide transparent sprite does not overwhelm a bigger hull',()=>{
  const box=(ratio)=>{const width=300,height=215,renderedWidth=Math.min(width,height*ratio);return {width,height,renderedWidth,renderedHeight:renderedWidth/ratio};};
  const small=box(900/668),large=box(582/550);
  const visible=(id,frame,alpha)=>shipPeakScale(id,frame)*frame.renderedWidth*alpha;
  assert.ok(visible('constitution',large,.986)>visible('mary-celeste',small,.986));
  for(const {id} of shipStock())for(const ratio of [.96,1.1,1.97]){
    const frame=box(ratio),s=shipPeakScale(id,frame);
    assert.ok(frame.renderedHeight*s<=frame.height+.001 && frame.renderedWidth*s<=frame.width+.001);
  }
});
