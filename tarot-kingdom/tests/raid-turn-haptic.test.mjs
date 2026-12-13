import test from 'node:test';
import assert from 'node:assert/strict';
import { createRaidTurnHaptic, pulseRaidTurn } from '../public/js/kingdomTable/raidTurnHaptic.js';

function view(turn = 0, events = [], phase = 'play') {
    const card = {id:'wand-3',suit:'wand',num:3,major:false};
    const players = [0,1].map(() => ({hand:[card],grave:[]}));
    const round = {turn,phase,events,players,deck:[],field:{kind:null,plays:[]},passed:[]};
    return {code:'LOCAL1',raid:{},status:'playing',members:[{cpu:false},{cpu:false}],match:{played:1,round}};
}
test('raid turn entry, polls, reconnect, selection and a second genuine lead', () => {
    const observe = createRaidTurnHaptic();
    assert.equal(observe(view()), false);
    assert.equal(observe(view(1)), false);
    const events = [{type:'pass',by:1}];
    assert.equal(observe(view(0,events)), true);
    assert.equal(observe(view(0,events)), false);
    events.push({type:'draw',by:0});
    assert.equal(observe(view(0,events)), false);
    assert.equal(observe(view(0,events,'exchange')), false);
    assert.equal(observe(view(0,events)), false);
    events.push({type:'play',by:0},{type:'cut',by:0},{type:'clear',by:0});
    assert.equal(observe(view(0,events)), true);
    assert.equal(observe(view(0,events),true), false);
    assert.equal(observe(view(0,events)), false);
});
test('fresh solo start and lobby start pulse once; restored games and background snapshots stay quiet', () => {
    const observe = createRaidTurnHaptic(), fresh = {...view(),raidStarted:true};
    assert.equal(observe(fresh), true);
    assert.equal(observe(fresh), false);
    observe(null);
    assert.equal(observe(view()), false);
    observe({...view(),code:'OTHER1',status:'waiting',match:null});
    assert.equal(observe({...view(),code:'OTHER1'}), true);
    observe(view(1));
    assert.equal(observe(view(),true), false);
    assert.equal(observe(view()), false);
});
test('only actionable live raid members are eligible, including authorized simultaneous choices', () => {
    for (const alter of [
        v=>{v.raid=null;}, v=>{v.raid.departed=true;}, v=>{v.raid.clockExpired=true;},
        v=>{v.raid.outcome='retreat';}, v=>{v.members=[];}, v=>{v.members[0].cpu=true;},
        v=>{v.members[0].departed=true;}, v=>{v.match.round.players[0].hand=[];},
        v=>{v.match.round.phase='over';}
    ]) {
        const observe=createRaidTurnHaptic(), v=view();
        observe(view(1)); alter(v); assert.equal(observe(v), false);
    }
    const observe=createRaidTurnHaptic(), choice=view(1,[],'deathSwap');
    observe(view(1)); choice.match.round.deathSwapCanChoose=true;
    assert.equal(observe(choice), true);
    assert.equal(observe(choice), false);
    choice.match.round.deathSwapCanChoose=false;
    assert.equal(observe(choice), false);
});
test('35 ms is sent once per request only on a visible, activated, supported browser', () => {
    const sent=[], device={vibrate(value){sent.push(value);},userActivation:{hasBeenActive:false}};
    pulseRaidTurn(device,'visible');
    device.userActivation.hasBeenActive=true;
    pulseRaidTurn(device,'hidden');
    pulseRaidTurn({},'visible');
    pulseRaidTurn({vibrate(){throw Error('disabled');}},'visible');
    assert.deepEqual(sent,[]);
    pulseRaidTurn(device,'visible');
    assert.deepEqual(sent,[35]);
});
