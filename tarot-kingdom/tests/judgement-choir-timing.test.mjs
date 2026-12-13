import test from 'node:test';
import assert from 'node:assert/strict';
import { showAbilityTransfer, showKnightVanish } from '../public/js/kingdomTable/abilityTransfer.js';

test('the resurrection choir starts when the recovered card lifts, not during the other transfer',()=>{
    const oldDoc=globalThis.document;
    const fake=()=>({style:{setProperty(){}},classList:{add(){}},isConnected:false,remove(){this.isConnected=false;}});
    globalThis.document={createElement:fake};
    try {
        const box={left:30,top:40,width:60,height:90};
        for(const {kind,moving,expected} of [
            {kind:'resurrection',moving:true,expected:'lift'},
            {kind:'resurrection',moving:false,expected:'now'},
            {kind:'hang',moving:true,expected:'never'}
        ]){
            const timers=[];let played=0, flight;
            showAbilityTransfer({layer:{append(n){n.isConnected=true;}},table:box,from:box,to:box,card:fake(),kind,moving,
                label:kind,later:(ms,fn)=>timers.push([ms,fn]),fly:(_c,_f,_t,o)=>{flight=o;},
                onResurrect:()=>{played++;}});
            if(expected==='lift'){
                assert.equal(played,0);
                timers.find(([ms])=>ms===flight.delay)[1]();
                assert.equal(played,1);
            }else{
                timers.forEach(([,fn])=>fn());
                assert.equal(played,expected==='now'?1:0);
            }
        }
    }finally{globalThis.document=oldDoc;}
});


test('Hanged lands only when the card gets there, and Knight sounds just as the card starts vanishing',()=>{
    const old=globalThis.document, oldGlobal=globalThis.window;
    const fake=()=>({style:{setProperty(){}},classList:{add(){}},setAttribute(){},removeAttribute(){},append(){},isConnected:false,remove(){this.isConnected=false;}});
    globalThis.document={createElement:fake};
    const box={left:30,top:40,width:60,height:90};
    try {
        const layer={append(n){n.isConnected=true;}};
        const taps=[],timers=[];let flight;
        const later=(ms,fn)=>timers.push([ms,fn]);
        showAbilityTransfer({layer,table:box,from:box,to:box,card:fake(),kind:'hang',moving:true,label:'HANGED',later,fly(_c,_f,_t,options){flight=options;},onHanged:a=>taps.push(a)});
        assert.deepEqual(taps,[]);
        timers.find(([ms])=>ms===Math.round(flight.duration*.16))[1]();
        assert.deepEqual(taps,['tug']);
        timers.find(([ms])=>ms===Math.round(flight.duration*.76))[1]();
        assert.deepEqual(taps,['tug','land']);
        timers.length=0;
        showKnightVanish({layer,table:box,from:box,card:fake(),label:'BANISH',later,moving:true,onVanish:()=>taps.push('vanish')});
        assert.equal(taps.length,2);
        timers.find(([ms])=>ms===173)[1]();
        assert.deepEqual(taps,['tug','land','vanish']);
    }finally{
        globalThis.document=old;globalThis.window=oldGlobal;
    }
});
