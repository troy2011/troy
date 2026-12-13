import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import {createMatch} from '../public/js/kingdomTable/match.js';
import {startPoolRound, settlePoolRound} from '../public/js/kingdomTable/roundPool.js';
import {AGAINST_TIDE_KEY as key} from '../public/js/kingdomTable/againstTide.js';
import {addPracticeRecords,readPracticeRecords} from '../public/js/kingdomTable/roleRecords.js';
import {findFlag,crossedFlags} from '../public/js/kingdomTable/flagPresentation.js';
import {handsFor,deckForHands} from './helpers/openingHands.mjs';

const opening = ['wand-2','coin-2','wand-3','coin-3','wand-4','coin-4','cup-10','major-0'];
const deck = R.buildDeck();
const card = id => deck.find(c=>c.id===id);
const events = r => r.events.filter(e=>e.type==='secretAchievement'&&e.secretId===key);
const flag = {type:'secretAchievement',by:0,secretId:key};
function make(last, seats=3) {
    const match=createMatch({players:seats});
    const hands=handsFor(seats,{0:[...opening.slice(0,-1),last]});
    const round=startPoolRound(match,deckForHands(hands,0,'major-20'));
    return {match,round};
}
function finish(match,round,winner=0) {
    // Resolve the real last play after a controlled mid-round position.
    Object.assign(round,{phase:'play',turn:winner,winner:null,back:false,cut:false,lock:null,
        field:{kind:null,count:0,role:null,plays:[]}});
    round.players[winner].hand=[card('sword-13')];
    assert.ok(R.play(round,winner,['sword-13'],'normal').ok);
    const result=settlePoolRound(match);
    assert.equal(settlePoolRound(match),result);
    return result;
}
test('initial eight use game ranks and round winner, not the hand at the end or the match winner',()=>{
    for (const [last,expected,seats] of [['major-0',true,3],['major-10',true,4],
          ['sword-10',true,3],['major-11',false,4],['wand-15',false,3],['cup-11',false,3]]) {
        const {match,round}=make(last,seats);
        assert.equal(round.againstTideOpening[0],expected,last);
        assert.deepEqual(events(round),[]);
        const result=finish(match,round);
        assert.equal(match.over,false);
        assert.equal(result.winnerHan,2,'no scoring bonus');
        assert.deepEqual(events(round),expected?[flag]:[],last);
    }
});
test('old rounds, draws and a different winner cannot award for an eligible losing seat',()=>{
    const legacy=make('major-0');
    delete legacy.round.againstTideOpening;
    finish(legacy.match,legacy.round);
    assert.deepEqual(events(legacy.round),[]);
    const drawn=make('major-0');
    drawn.round.phase='over';
    settlePoolRound(drawn.match);
    assert.deepEqual(events(drawn.round),[]);
    const lost=make('major-0');
    assert.equal(lost.round.againstTideOpening[1],false);
    finish(lost.match,lost.round,1);
    assert.deepEqual(events(lost.round),[]);
});
test('practice records unlock the exact hidden flag on the first qualifying win',()=>{
    const saved=new Map();
    const storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
    assert.deepEqual(crossedFlags({},{}).filter(f=>f.id===key),[]);
    assert.equal(addPracticeRecords([flag],1,storage),false);
    assert.equal(addPracticeRecords([flag],0,storage),true);
    const counts=readPracticeRecords(storage);
    assert.equal(counts[key],1);
    assert.equal(crossedFlags({},counts).find(f=>f.id===key),findFlag(key));
    assert.equal(findFlag(key).goal,1);
    assert.equal(findFlag(key).image,'assets/tarot-kingdom-table/role-flags-v1/against-the-tide-transparent.webp');
});
