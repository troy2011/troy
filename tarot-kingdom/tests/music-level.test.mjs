import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createMusic, musicTrack} from '../public/js/kingdomTable/bgm.js';

test('match music retains the authored loop at the final decoded frame, never beyond it', ()=>{
  const entry={loopStart:37.384,loopEnd:86.912};
  for (const rate of [44100,48000]){
    const frames=Math.round(entry.loopEnd*rate);
    const duration=frames/rate;
    assert.deepEqual(musicTrack(entry,'match',duration,rate),{loop:true,start:37.384,end:86.912,gap:0});
    const shorter=(frames-1)/rate;
    assert.deepEqual(musicTrack(entry,'match',shorter,rate),{loop:true,start:0,end:shorter,gap:0});
    assert.deepEqual(musicTrack({...entry,loopStart:duration},'match',duration,rate),
      {loop:true,start:0,end:duration,gap:0});
  }
});

test('a calm cue dips and restores the gain without restarting the boss loop', async()=>{
  const targets=[],start=[],stop=[];
  const connect=node=>node;
  const context={state:'running',currentTime:1,destination:{},
    createGain(){return {connect,disconnect(){},gain:{value:1,setValueAtTime(){},linearRampToValueAtTime(){},
      cancelScheduledValues(){},setTargetAtTime(value){targets.push(value)}}}},
    createBufferSource(){return {connect,disconnect(){},start(...args){start.push(args)},stop(...args){stop.push(args)}}},
    async decodeAudioData(){return {duration:200}}
  };
  const music=createMusic({makeContext:()=>context,base:new URL('https://example.test/'),hidden:()=>false,
    read:()=>null,write:()=>{},fetchAsset:async()=>({ok:true,json:async()=>({}),arrayBuffer:async()=>new ArrayBuffer(0)})});
  music.setScene('kraken');
  music.unlock();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(start,[[1,.455]]);
  music.setLevel(.82);
  music.setLevel(.82);
  music.setScene('kraken');
  music.setLevel(1);
  assert.deepEqual(targets,[.82,1]);
  assert.equal(start.length,1);
  assert.equal(stop.length,0);
});

test('nearby raid keeps the same boss loop, glides across a hysteresis band and resumes in time', async()=>{
  const starts=[],stops=[],rateEvents=[];
  const gain={value:1,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}};
  const connect=n=>n;
  const playbackRate={cancelScheduledValues(){},setValueAtTime(v,t){rateEvents.push(['start',v,t]);},
    linearRampToValueAtTime(v,t){rateEvents.push(['ramp',v,t]);}};
  const ctx={state:'running',currentTime:0,destination:{},
    createGain:()=>({connect,disconnect(){},gain}),
    createBufferSource:()=>({connect,disconnect(){},start(...a){starts.push(a)},stop(){stops.push(true)},playbackRate}),
    async decodeAudioData(){return {duration:200}}};
  let hidden=false;
  const music=createMusic({makeContext:()=>ctx,hidden:()=>hidden,read:()=>null,write:()=>{},base:new URL('https://example.test/'),
    fetchAsset:async()=>({ok:true,json:async()=>({}),arrayBuffer:async()=>new ArrayBuffer(0)})});
  const ready=()=>new Promise(r=>setImmediate(r));
  music.setScene('kraken','raid-kraken');music.unlock();await ready();
  music.setRaidDistance(130);assert.equal(rateEvents.length,0);
  ctx.currentTime=2;music.setRaidDistance(120);
  assert.deepEqual(rateEvents,[['start',1,2],['ramp',1.08,3.5]]);
  music.setRaidDistance(121);music.setRaidDistance(119);music.setRaidDistance(143);
  assert.equal(rateEvents.length,2);
  ctx.currentTime=2.75;music.setRaidDistance(144);
  assert.deepEqual(rateEvents.slice(-2),[['start',1.04,2.75],['ramp',1,4.25]]);
  ctx.currentTime=6;music.setRaidDistance(60);
  assert.deepEqual(rateEvents.slice(-2),[['start',1,6],['ramp',1.08,7.5]]);
  ctx.currentTime=8;music.setRaidDistance(null); // Jackpot, outcome, or withdrawal
  assert.deepEqual(rateEvents.slice(-2),[['start',1.08,8],['ramp',1,9.5]]);
  assert.equal(starts.length,1);assert.equal(stops.length,0);
  ctx.currentTime=10;hidden=true;await music.sync();
  ctx.currentTime=13;hidden=false;await music.sync();
  assert.equal(starts.length,2);
  // 0.455 cue + 10s audible + 0.045s on the interrupted first ramp + 0.16s on the second.
  assert.ok(Math.abs(starts[1][1]-10.66)<1e-9,JSON.stringify(starts));
  music.setOn(false);const n=starts.length;
  music.setRaidDistance(19);await music.sync();assert.equal(starts.length,n);
  music.setScene('kraken');music.setOn(true);await ready();
  const k=rateEvents.length;
  music.setRaidDistance(450);music.setRaidDistance(6);
  assert.equal(rateEvents.length,k,'normal non-raid boss ignores proximity');
});
