import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRaidSceneAudioTracker} from '../public/js/kingdomTable/raidSceneAudio.js';
const e=(kind,state='pending',previewing=false,id=1,round=2)=>({competitive:true,encounter:{kind,id,round,state,previewing}});
test('raid scene sound runs on phase changes only; wave forecast belongs to the played card',()=>{
    const track=createRaidSceneAudioTracker();
    assert.deepEqual(track('one',e('wave','pending',true),2),[]);
    assert.deepEqual(track('one',e('wave'),2),['wave-reveal']);
    assert.deepEqual(track('one',e('wave'),2),[]);
    assert.deepEqual(track('one',e('wave','missed'),2),['wave-missed']);
    assert.deepEqual(track('one',e('wave','missed'),2),[]);
    assert.deepEqual(track('two',e('wave','missed'),2),[]);
});
test('deck fish does not announce the same appearance twice or reach other players',()=>{
    const track=createRaidSceneAudioTracker(),other=createRaidSceneAudioTracker();
    assert.deepEqual(track('room',e('school','pending',true),2),['school-hint']);
    assert.deepEqual(other('room',{competitive:true},2),[]);
    assert.deepEqual(track('room',e('school'),2),[]);
    assert.deepEqual(track('room',e('school','great'),2),['school-great']);
    assert.deepEqual(other('room',{competitive:true},2),[]);
});
test('JP enters and tops out once per voyage and does not affect a normal game',()=>{
    const track=createRaidSceneAudioTracker(),jp=state=>({competitive:true,jackpot:{state}});
    assert.deepEqual(track('room',jp('active'),4),['jp-open']);
    assert.deepEqual(track('room',jp('active'),4),[]);
    assert.deepEqual(track('room',jp('won'),4),['jp-win']);
    assert.deepEqual(track('room',jp('won'),4),[]);
    assert.deepEqual(track('room',{jackpot:{state:'active'}},4),[]);
    assert.deepEqual(track('second',jp('active'),4),['jp-open']);
});

test('barrel audio follows fresh appearance and recovery once, not reconnect or dismissal',()=>{
    const track=createRaidSceneAudioTracker();
    const view=state=>({competitive:true,barrel:{state,round:2}});
    assert.deepEqual(track('room',view('pending'),2),['barrel-show']);
    assert.deepEqual(track('room',view('pending'),2),[]);
    assert.deepEqual(track('room',view('great'),2),['barrel-great']);
    assert.deepEqual(track('room',view('great'),2),[]);
    assert.deepEqual(track('other',view('great'),2),[]);
});

test('an existing barrel does not sound again when it carries into the next deal',()=>{
    const track=createRaidSceneAudioTracker();
    assert.deepEqual(track('room',{competitive:true,barrel:{state:'pending',id:1,round:1}},1),['barrel-show']);
    assert.deepEqual(track('room',{competitive:true,barrel:{state:'pending',id:1,round:2}},2),[]);
    assert.deepEqual(track('room',{competitive:true,barrel:{state:'swept',id:1,round:2}},2),[]);
});
