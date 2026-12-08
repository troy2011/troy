import {test} from 'node:test';
import assert from 'node:assert/strict';
import {devilSoulRoute,showDevilSouls,DEVIL_SOUL_MS} from '../public/js/kingdomTable/devilSouls.js';
const box={left:44,top:70,width:20,height:18};
const target={x:159,y:275};
test('soul resolves from the seat center toward the chest with staggered departures',()=>{
 const first=devilSoulRoute(box,target), second=devilSoulRoute(box,target,1);
 assert.deepEqual(first.origin,{x:54,y:79});
 assert.equal(first.x,105);
 assert.equal(first.y,196);
 assert.notEqual(first.lurchX,second.lurchX);
 assert.equal(second.delay,65);
 assert.equal(devilSoulRoute({...box,width:0},target),null);
 assert.equal(devilSoulRoute(box,null),null);
});
const mock = ()=>{
 const make=()=>({atts:{},children:[],style:{setProperty(){}},setAttribute(k,v){this.atts[k]=v},append(e){this.children.push(e)},remove(){this.removed=true}});
 const doc={createElement:make,createElementNS:make};
 return {...make(),ownerDocument:doc};
};
test('no travel without a penalty or with reduced motion',()=>{
 const layer=mock(), cues=[];
 const show=(losses,moving)=>showDevilSouls({layer,target,losses,moving,later(){},fallback:b=>cues.push(b)});
 show([],true);assert.equal(layer.children.length,0);
 show([{pill:box}],false);assert.deepEqual(cues,[box]);assert.equal(layer.children.length,0);
});
test('a single chest receives one soul and one loss label per actual penalty',()=>{
 const layer=mock(), scheduled=[];
 showDevilSouls({layer,target,losses:[{pill:box},{portrait:{...box,left:210},pill:box}],moving:true,
  later:(ms,f)=>scheduled.push([ms,f]),fallback(){assert.fail('valid geometry should animate')}});
 assert.equal(layer.children.filter(n=>n.className==='kt-devil-soul-chest').length,1);
 assert.equal(layer.children.filter(n=>n.className==='kt-devil-soul-wisp').length,2);
 assert.deepEqual(layer.children.filter(n=>n.className==='kt-devil-soul-loss').map(n=>n.innerHTML),['−1Đ','−1Đ']);
 assert.ok(scheduled.every(([ms])=>ms===DEVIL_SOUL_MS));
 for(const [,f] of scheduled)f();
 assert.ok(layer.children.every(n=>n.removed));
});
