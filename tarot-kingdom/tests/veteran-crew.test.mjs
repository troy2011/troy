import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/js/kingdomTable/rules.js';
import { chooseCrewAction } from '../server/crew-ai.mjs';
import { chooseAction } from '../public/js/kingdomTable/ai.js';
import { SOLO_CPU_POLICY } from '../server/cpu-calibration.mjs';
import { startGame, viewRoom, forfeitCpuGame } from '../server/game.mjs';
const rng = seed => () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const ids=['fishman-veteran','skeleton-zombie'];
const roomFor=(id,n=4)=>({cpuPolicy:SOLO_CPU_POLICY,members:Array.from({length:n},()=>({id:null,cpuRosterId:id,rating:id===ids[0]?1400:1475}))});
const mask=list=>new Proxy(list,{get(t,k){if(k!=='length')throw Error('nonpublic hand or deck read');return t.length;}});
const act=(r,p,a)=>a.type==='play'?R.play(r,p,a.ids,a.kind):R[a.type](r,p,a.id);
test('new profiles only appear in rated ordinary matchmaking; never replace arms or leak into practice/legacy AI',t=>{
    const source=rng(750);t.mock.method(crypto,'getRandomValues',v=>{for(let i=0;i<v.length;i++)v[i]=Math.floor(source()*2**32);return v;});
    for(const count of [3,4]){
        let found=new Set();
        for(let i=0;i<32 && found.size<2;i++){
            const room={owner:'p',seats:count,status:'waiting',members:[{id:'p',name:'player',rating:1500}]};
            startGame(room);
            const view=viewRoom(room,'p');
            for(const m of view.members.slice(1))if(ids.includes(m.cpuRosterId)){
                found.add(m.cpuRosterId);
                assert.equal(m.rating,m.cpuRosterId===ids[0]?1400:1475);
            }
            const ratings=room.members.slice(1).map(m=>m.rating);
            assert.ok(forfeitCpuGame(room,0).ok);assert.deepEqual(room.results[0].comparisons.map(c=>c.rating),ratings);
        }
        assert.deepEqual([...found].sort(),ids);
    }
    for(const crimson of [false,true]){
        const room={owner:'p',seats:3,kraken:true,crimsonKraken:crimson,krakenRated:true,
            status:'waiting',members:[{id:'p',rating:crimson?1500:1400,name:'p'}]};
        startGame(room);assert.equal(room.seats,crimson?4:3);
        assert.ok(room.members.slice(1).every(m=>!m.cpuRosterId&&m.rating===room.members[0].rating));
    }
});
test('new policies never inspect real opponent/deck cards or secret selections; all actions legal for 3/4 players',()=>{
    for(let seed=1;seed<=20;seed++){
        const n=3+seed%2,r=R.createRound({players:n,rng:rng(seed)});let i=0;
        while(i++<400 && r.phase!=='over'){
            const p=r.turn,id=ids[(seed+p)%2],room=roomFor(id,n);
            const visible={...r,deck:mask(r.deck),players:r.players.map((pl,q)=>q===p?pl:{...pl,hand:mask(pl.hand)})};
            Object.defineProperty(visible,'deathSwap',{get(){throw Error('secret choices');}});
            const before=structuredClone(r),a=chooseCrewAction(visible,p,room,rng(seed));
            assert.deepEqual(chooseCrewAction(r,p,room,rng(seed)),a);
            assert.deepEqual(r,before);
            assert.ok(act(r,p,a).ok,JSON.stringify({seed,p,a}));
        }
        assert.equal(r.phase,'over');
    }
});
test('holding the same seat profile does not key decisions to opponent ratings, and an untagged room keeps legacy policy',()=>{
    const r=R.createRound({players:3,rng:rng(123)}),p=r.turn;
    for(const id of ids){
        const room=roomFor(id,3),a=chooseCrewAction(r,p,room,rng(113));
        room.members[(p+1)%3].rating=2800;
        assert.deepEqual(chooseCrewAction(r,p,room,rng(113)),a);
        delete room.cpuPolicy;room.members[p].strategyRating=870;
        assert.deepEqual(chooseCrewAction(r,p,room,rng(113)),chooseAction(r,p,{rating:870,random:rng(113)}));
    }
});

test('the zombie keeps a genuine four-card straight wait instead of blindly holding its high card',()=>{
    const deck=R.buildDeck(),find=id=>deck.find(c=>c.id===id);
    const r=R.createRound({players:4,deck});
    Object.assign(r,{phase:'play',turn:0,last:0,back:false,lock:null,cut:false,drew:true,
        field:{kind:null,count:0,plays:[]},aside:[],deck:[],events:[]});
    const own=['major-6','wand-14','sword-3','coin-4','coin-7'].map(find);
    r.players[0].hand=own;
    const other=deck.filter(c=>!own.includes(c));
    for(let seat=1;seat<4;seat++)r.players[seat].hand=other.slice((seat-1)*5,seat*5);
    const play=chooseCrewAction(r,0,roomFor('skeleton-zombie'),rng(2));
    assert.deepEqual(play,{type:'play',ids:['wand-14'],kind:'normal'});
    const rest=own.filter(c=>!play.ids.includes(c.id));r.players[0].hand=rest;
    // No opponent face or actual draw was used; each unseen minor five is an out.
    assert.equal(other.filter(c=>R.checkCall({...r,cut:c.num===8,
        field:{kind:'normal',count:1,plays:[{cards:[c]}]}},0,rest).ok).length,4);
});
