import assert from 'node:assert/strict';
import test from 'node:test';
import * as Rules from '../public/js/kingdomTable/rules.js';
import {createMatch} from '../public/js/kingdomTable/match.js';
import {viewRoom} from '../server/game.mjs';
import {skipsViewer,skippedSeats,nextSkipStamps} from '../public/js/kingdomTable/selfSkip.js';

const deck=Rules.buildDeck(), card=id=>deck.find(c=>c.id===id);
function fixture(seats,actor,ids) {
    const round=Rules.createRound({players:seats});
    Object.assign(round,{
        players:Array.from({length:seats},(_,seat)=>({hand:seat===actor
            ? [...ids.map(card),card('wand-7')]
            : [card('cup-7'),card('coin-4'),card('sword-8')],grave:[],exiled:[]})),
        field:{kind:null,count:0,role:null,plays:[]},
        phase:'play',turn:actor,last:actor,dealer:actor,events:[],passed:[],back:false,lock:null,direction:-1
    });
    return round;
}
for (const seats of [3,4]) test(`real skips target exactly the seats passed over, for all actors and rotations (${seats} seats)`,()=>{
    for(let actor=0;actor<seats;actor++)for(const [ids,count] of [
        [['wand-5'],1],[['major-5'],2],[['wand-5','cup-5'],2],[['major-5','wand-5'],3],[['major-5','wand-5','cup-5'],4]
    ]){
        const round=fixture(seats,actor,ids);
        assert.equal(Rules.play(round,actor,ids,'normal').ok,true);
        const skip=round.events.findIndex(e=>e.type==='skip');
        assert.equal(round.events[skip].count,count);
        assert.equal(round.turn,count>=seats-1?actor:(actor+count+1)%seats);
        assert.equal(round.field.kind,count>=seats-1?null:'normal');
        const match=createMatch({players:seats});
        match.round=round;
        const room={code:'SKIP44',owner:'seat0',seats,status:'playing',turnAt:Date.now(),match,
            members:Array.from({length:seats},(_,seat)=>({id:'seat'+seat,name:'Seat '+seat,rating:1000}))};
        for(let viewer=0;viewer<seats;viewer++){
            const wants=viewer!==actor&&(viewer-actor+seats)%seats<=count;
            assert.equal(skipsViewer(round.events,skip,seats,viewer),wants);
            const history=viewRoom(room,'seat'+viewer,1).match.round.events;
            assert.equal(skipsViewer(history,skip,seats,0),wants);
            const targets=Array.from({length:Math.min(seats-1,count)},(_,i)=>(actor-viewer+seats+i+1)%seats);
            assert.deepEqual(skippedSeats(history,skip,seats),targets);
            assert.deepEqual(nextSkipStamps([],history,0,seats),count>=seats-1?[]:targets);
        }
    }
});

test('round reveal, finishing five, auto-pass and stale skip never produce a personal skip',()=>{
    const state=fixture(4,3,['major-5']);
    state.players[3].hand=[card('major-5')];
    assert.equal(Rules.play(state,3,['major-5'],'normal').ok,true);
    assert.equal(state.events.some(event=>event.type==='skip'),false);
    for (const type of ['start','deal','pass','clear','win','drawn','draw','cede']) {
        const events=[{type:'play',by:3,kind:'normal'},{type,auto:true},{type:'skip',count:2}];
        assert.equal(skipsViewer(events,2,4,0),false);
    }
    const isolated=[{type:'skip',count:2}];
    assert.equal(skipsViewer(isolated,0,4,0),false);
});

test('seat SKIP survives a redraw, never replays history and never doubles as PASS',()=>{
    const events=[{type:'play',by:3,kind:'normal'},{type:'skip',count:2}];
    assert.deepEqual(nextSkipStamps([],events,events.length,4),[]); // reconnect after the effect
    const visible=nextSkipStamps([],events,0,4);
    assert.deepEqual(visible,[0,1]);
    assert.deepEqual(nextSkipStamps(visible,events,events.length,4),visible);
    assert.deepEqual(nextSkipStamps(visible,[...events,{type:'pass',auto:true,by:0}],2,4),[1]);
    for (const type of ['play','pass','draw','cede','clear','deal','win','drawn']) {
        assert.deepEqual(nextSkipStamps(visible,[...events,{type,by:2}],2,4),[]);
    }
    assert.deepEqual(nextSkipStamps(visible,[...events,{type:'play',by:2,kind:'normal'},{type:'skip',count:1}],2,4),[3]);
});
