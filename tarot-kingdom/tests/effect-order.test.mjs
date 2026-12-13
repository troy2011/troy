import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
// An untouched v22 engine is also directly tested by the production API/browser harness.
for (const wasBack of [false,true]) test('11 commits reversal or restore before every CPU level plans',()=>{
    const deck=R.buildDeck(),card=id=>deck.find(c=>c.id===id);
    const state=R.createRound({players:3});
    Object.assign(state,{players:[['wand-11','wand-2'],['cup-9','cup-13'],['sword-2']].map(ids=>({hand:ids.map(card),grave:[],exiled:[]})),
      field:{kind:null,count:0,plays:[],role:null},turn:0,last:0,phase:'play',winner:null,back:wasBack,lock:null,cut:false,passed:[],events:[],direction:1});
    assert.equal(R.play(state,0,['wand-11'],'normal').ok,true);
    assert.equal(state.back,!wasBack);assert.equal(state.turn,1);
    assert.deepEqual(state.events.map(event=>event.type),['play','back']);
    const legal=wasBack?'cup-13':'cup-9',illegal=wasBack?'cup-9':'cup-13';
    assert.deepEqual(R.listMoves(state,1).map(move=>move.cards[0].id),[legal]);
    const wrong=structuredClone(state);wrong.back=wasBack;
    assert.deepEqual(R.listMoves(wrong,1).map(move=>move.cards[0].id),[illegal]);
    for(const rating of [undefined,900,1050,1140,1500])
        assert.deepEqual(chooseAction(state,1,{rating,random:()=>.9}).ids,[legal]);
    assert.equal(R.play(state,1,[illegal],'normal').ok,false);
    assert.equal(R.play(state,1,[legal],'normal').ok,true);
});
