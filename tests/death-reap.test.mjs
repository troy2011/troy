import test from 'node:test';
import assert from 'node:assert/strict';
import {deathReapBatches, DEATH_REAP_MS, DEATH_REAP_STRIKE_MS, DEATH_REAP_GRAVE_MS, fieldOmen, judgementOmen, showDeathReap} from '../public/js/kingdomTable/deathReap.js';

const discard=(from,by=0)=>({type:'deathDecree',from,by,card:{id:'coin-'+(11+from)}});
test('one cue is emitted per clear and only for that clear’s actual discards',()=>{
    const first={type:'clear',by:0},second={type:'clear',by:1},without={type:'clear',by:2};
    const a=discard(1),b=discard(2),c=discard(0,1);
    const batches=deathReapBatches([{type:'pass'},a,b,{type:'feedTheFish',by:0},first,{type:'play'},c,second,without]);
    assert.deepEqual([...batches],[[first,[a,b]],[second,[c]]]);
    assert.equal(deathReapBatches([discard(2,1),first]).size,0);
    assert.equal(deathReapBatches([a,{type:'play'},first]).size,0);
});

test('the omen belongs to a normal play containing Death, not a rank or a previous field card',()=>{
    assert.equal(fieldOmen({cards:[{major:true,num:13}]}),'death');
    assert.equal(fieldOmen({cards:[{major:true,num:15}]}),'devil');
    assert.equal(fieldOmen({start:true,cards:[{major:true,num:13}]}),null);
    assert.ok(!fieldOmen({cards:[{major:false,num:13}]}));
    assert.equal(fieldOmen({cards:[{major:false,num:13},{major:true,num:13}]}),'death');
    assert.equal(fieldOmen({cards:[{major:false,num:13},{major:true,num:13}]},'role'),null);
    assert.ok(!fieldOmen(null));
});

test('only the true field-clear effects foreshadow; judging waiting is independent of the top card',()=>{
    const group=(...cards)=>({by:0,cards});
    const card=(num,major=true)=>({major,num});
    assert.equal(fieldOmen(group(card(12,false)),'normal',0),'knight');
    assert.equal(fieldOmen(group(card(12),card(12,false)),'normal',0),'hanged');
    assert.equal(fieldOmen(group(card(12,false)),'normal',1),null);
    for(const [offset,omen] of ['tower','star','moon','sun','judgement'].entries()) {
        assert.equal(fieldOmen(group(card(16+offset))),omen);
        assert.equal(fieldOmen(group(card(16+offset)),'role'),null);
    }
    for(const number of [5,8,11,14,21])assert.equal(fieldOmen(group(card(number))),null);
    assert.equal(judgementOmen({phase:'play',judgement:true,field:{plays:[group(card(6,false))]}}),true);
    assert.equal(judgementOmen({phase:'over',judgement:true}),false);
    assert.equal(judgementOmen({phase:'play',judgement:false}),false);
});

class DemoNode {
    children=[];
    classList={add:label=>{this.className=(this.className||'')+' '+label}};
    style={setProperty:(key,value)=>{this.style[key]=value}};
    append(...nodes){nodes.forEach(node=>{node.parent=this;this.children.push(node)})}
    remove(){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null}
    get isConnected(){return !!this.parent}
    setAttribute(key,value){this[key]=value}
}
for(const moving of [true,false])test('reaping cleanup and sounds with '+(moving?'motion':'reduced motion'),()=>{
    const previous=globalThis.document;
    globalThis.document={
        createElement:()=>new DemoNode(),
        createElementNS:ns=>Object.assign(new DemoNode(),{namespaceURI:ns}),
    };
    try{
        const layer=new DemoNode(), scheduled=[], sounds=[];
        const box=(left,top,width=50,height=70)=>({left,top,width,height});
        const faceA=Object.assign(new DemoNode(),{dataset:{card:'cup-11'}});
        const faceB=Object.assign(new DemoNode(),{dataset:{card:'sword-14'}});
        showDeathReap({layer,moving,table:box(20,160,360,170),grave:box(310,440),
            cards:[{from:box(22,60),face:faceA,back:new DemoNode()},{from:box(290,60),face:faceB,back:new DemoNode()}],
            later:(ms,run)=>scheduled.push([ms,run]),sound:name=>sounds.push(name)});
        assert.equal(layer.children.length,moving?3:1);
        const frame=layer.children[0];
        assert.equal(frame.children[0].textContent,'THE REAPING');
        assert.equal(frame.children.filter(n=>n.class==='kt-death-reap-trail').length,moving?1:0);
        if(moving)assert.deepEqual(layer.children.slice(1).map(n=>n.children[0].children[1].dataset.card),['cup-11','sword-14']);
        assert.equal(scheduled.at(-1)[0],moving?DEATH_REAP_MS:650);
        if(moving){
            assert.deepEqual(scheduled.map(([ms])=>ms),[DEATH_REAP_STRIKE_MS,DEATH_REAP_GRAVE_MS,DEATH_REAP_MS]);
            assert.ok(DEATH_REAP_STRIKE_MS>500 && DEATH_REAP_GRAVE_MS<DEATH_REAP_MS);
            const destinations=layer.children.slice(1).map(node=>parseFloat(node.style.left)+parseFloat(node.style['--kt-reap-gx']));
            assert.equal(destinations.length,2);
            assert.equal((destinations[0]+destinations[1])/2,200-27);
        }
        for(const [,run] of scheduled)run();
        assert.deepEqual(sounds,moving?['slash','snap']:[]);
        assert.deepEqual(layer.children,[]);
    }finally{globalThis.document=previous}
});
