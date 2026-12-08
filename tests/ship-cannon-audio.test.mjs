import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as tick} from 'node:timers/promises';

for (const closeAvailable of [true,false]) test(`ship cannon uses the close mix with the original as fallback (available: ${closeAvailable})`, async () => {
    const played = [];
    const connectable = values => ({connect(next){return next;},disconnect(){},...values});
    const param = () => ({value:0,setValueAtTime(){},setValueCurveAtTime(){},linearRampToValueAtTime(){}});
    globalThis.document = {hidden:false,addEventListener(){}};
    globalThis.localStorage = {getItem(){return null;},setItem(){}};
    globalThis.window = {AudioContext:class {
        sampleRate=4000; currentTime=1; state='running'; destination={};
        createGain(){return connectable({gain:param()});}
        createWaveShaper(){return connectable({});}
        createDynamicsCompressor(){return connectable({threshold:{},knee:{},ratio:{},attack:{},release:{}});}
        createConvolver(){return connectable({});}
        createBuffer(_,size){return {getChannelData:()=>new Float32Array(size)};}
        createBufferSource(){return connectable({playbackRate:param(),start(){played.push(this.buffer.name);},stop(){}});}
        async decodeAudioData(name){return {duration:2,name};}
    }};
    globalThis.fetch = async url => {
        const file=new URL(url).pathname.split('/').at(-1);
        return {ok:['cannon.mp3','gun.mp3','foam-pass-slow.mp3'].includes(file) || (closeAvailable && file==='cannon-close-v1.wav'),
            async arrayBuffer(){return file;}};
    };
    const sound = await import(`../public/js/kingdomTable/sfx.js?test-close=${closeAvailable}`);
    const shot = {weight:'small',index:0};
    sound.playRoleShip(shot);
    assert.deepEqual(played,[]);
    sound.unlock();
    await tick(0);
    sound.playRoleShip();
    sound.playRoleShip(shot);
    assert.deepEqual(played,['foam-pass-slow.mp3',closeAvailable?'cannon-close-v1.wav':'cannon.mp3']);
    sound.completeRole({rank:8},1,undefined,false);
    assert.equal(played.at(-1),'gun.mp3','a non-ship Royal retains its original accent');
    sound.setOn(false);
    sound.playRoleShip(shot);
    assert.equal(played.length,3);
});
