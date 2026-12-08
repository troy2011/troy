import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installJackpotCinema,JP_ENTRY_MS,JP_SETTLE_MS,JP_REVEAL_MS} from '../public/js/kingdomTable/raidJackpotCinema.js';

function scene(moving=true) {
    const hooks={}, nodes={}, changes=[], sounds=[];
    const ownerDocument={body:{append(){}},addEventListener:(k,v)=>hooks[k]=v,hidden:false};
    const root={ownerDocument,hidden:true,dataset:{},querySelector(selector){
        const token=selector.match(/"(.*?)"/)[1];
        return nodes[token]??={getAttribute(n){return this[n]}};
    }};
    const old=globalThis.document;
    globalThis.document=ownerDocument;
    const cinema=installJackpotCinema(root,{motion:()=>moving,sound:k=>sounds.push(k),onChange:k=>changes.push(k)});
    return {cinema,root,hooks,nodes,sounds,changes,restore(){globalThis.document=old;}};
}
test('a table input dismisses only the entry, never opens a dialog or blocks game interaction',()=>{
    const s=scene();
    try{
        s.cinema.entry({label:'第四局',subtitle:'総取り',key:'room1'});
        assert.equal(s.root.hidden,false);assert.equal(s.root.dataset.mode,'entry');
        assert.equal(s.nodes.rule.textContent,'総取り');assert.ok(s.cinema.remaining()<=JP_ENTRY_MS);
        s.hooks.pointerdown();
        assert.equal(s.root.hidden,true);
        assert.deepEqual(s.sounds,['jp-open','jp-interrupt']);
        assert.deepEqual(s.changes,['entry','']);
    }finally{s.cinema.syncKey(null);s.restore()}
});
test('settlement stages the actual winner and exact payout; a room change cancels it',()=>{
    const s=scene();
    try{
        s.cinema.settlement({key:'room1',flag:'real-equipment.webp',name:'Captain',points:245,title:'総取り',unit:'pt'});
        assert.equal(s.root.dataset.mode,'settlement');
        assert.equal(s.nodes.name.textContent,'Captain');
        assert.equal(s.nodes.amount.textContent,'+245');
        assert.equal(s.nodes.flag.src,'real-equipment.webp');
        assert.ok(s.cinema.remaining()<=JP_SETTLE_MS);
        assert.ok(JP_REVEAL_MS>0);
        s.hooks.pointerdown();assert.equal(s.root.hidden,false);
        s.cinema.syncKey('room2');assert.equal(s.root.hidden,true);
        assert.deepEqual(s.sounds,[]);
    }finally{s.cinema.syncKey(null);s.restore()}
});
test('reduced motion never shows a full screen reel and keeps short audio cues',()=>{
    const s=scene(false);
    try{
        s.cinema.entry({key:'room1'});
        s.cinema.settlement({key:'room1',points:90});
        assert.equal(s.root.hidden,true);
        assert.deepEqual(s.sounds,['jp-open-short','jp-win']);
    }finally{s.cinema.syncKey(null);s.restore()}
});
