import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import {firstVoyageDeck, collectVoyageLessons, preferVoyageEffect} from '../public/js/kingdomTable/firstVoyage.js';
import {chooseAction} from '../public/js/kingdomTable/ai.js';
import {createMatch} from '../public/js/kingdomTable/match.js';
import {startPoolRound,settlePoolRound} from '../public/js/kingdomTable/roundPool.js';

const dispatch=(r,a)=>a.type==='play'?R.play(r,r.turn,a.ids,a.kind):R[a.type](r,r.turn,a.id);
test('real deck and rules allow several choices, a pass, and completion without a required move',()=>{
    for (const first of ['wand-7','cup-4','pass']) {
        let seed=20261204;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
        const m=createMatch({players:3,rng}), r=startPoolRound(m,firstVoyageDeck()), seen=new Set();
        assert.equal(r.field.plays[0].cards[0].id,'wand-4');
        assert.equal(r.deck.length,31);
        assert.equal(R.listMoves(r,0).filter(move=>move.cards.length===1).length,7);
        const firstAction=first==='pass'?{type:'pass'}:{type:'play',ids:[first],kind:'normal'};
        assert.ok(dispatch(r,firstAction).ok);
        assert.equal(r.players[0].hand.some(c=>c.id==='cup-4'),first!=='cup-4');
        for(let i=0;i<250&&r.phase!=='over';i++){
            if(R.resolveForcedPasses(r))continue;
            const action=r.turn!==0&&preferVoyageEffect(r,r.turn,seen)
                ||chooseAction(r,r.turn,{rating:r.turn===0?1100:1000,random:rng});
            const cursor=r.events.length;
            assert.ok(dispatch(r,action).ok,JSON.stringify({action,phase:r.phase}));
            collectVoyageLessons(r,r.events.slice(cursor),seen);
        }
        assert.equal(r.phase,'over'); assert.ok(settlePoolRound(m));
    }
});
test('effect coach queues only actual new effects, never a ranked card which did not activate',()=>{
    const seen=new Set(),r={phase:'play'};
    const rank5={type:'play',by:1,kind:'normal',cards:[{id:'wand-5'}]};
    assert.deepEqual(collectVoyageLessons(r,[rank5],seen),[]);
    const activated=[rank5,{type:'skip',count:1}];
    const result=collectVoyageLessons(r,activated,seen);
    assert.equal(result[0].key,'skip');assert.equal(result[0].actor,1);
    assert.deepEqual(collectVoyageLessons(r,activated,seen),[]);
    const reset=collectVoyageLessons(r,[{type:'back',on:false}],seen);
    assert.equal(reset[0].on,false);
});
test('advanced voyage keeps its separate full deck with authentic Major cards',()=>{
    const deck=firstVoyageDeck(true),r=R.createRound({players:3,deck});
    assert.equal(deck.length,78);
    assert.equal(new Set(deck.map(c=>c.id)).size,78);
    assert.equal(r.players[0].hand.find(c=>c.id==='major-14')?.major,true);
    assert.equal(r.openingWin,null);
});
