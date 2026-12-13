import {test} from 'node:test';
import assert from 'node:assert/strict';
import {avatars} from '../public/js/kingdomTable/avatarArt.js';
import {ROLE_CUTIN_MS,roleFace,cutinPortrait,roleAnticipationMs,startRoleLanding} from '../public/js/kingdomTable/roleCinematic.js';
import {makeRoleJuice} from '../public/js/kingdomTable/roleJuicePlan.js';

test('each v31 avatar and default NPC supplies a bounded portrait and eye position',()=>{
    const faces=avatars.map(a=>roleFace(a,null,'/art')).concat(['captain','rogue','sailor'].map(n=>roleFace(null,n,'/art')));
    assert.equal(faces.length,25);
    for(const {src,eyes,height} of faces){
        assert.ok(src);assert.ok(height>400);
        assert.ok(eyes.length>0&&eyes.length<=2);
        for(const [x,y] of eyes)assert.ok(x>=0&&x<=240&&y>=0&&y<=180);
    }
    assert.equal(roleFace(null,null,'/art'),null);
    assert.ok(ROLE_CUTIN_MS>300&&ROLE_CUTIN_MS<=500);
    const original=globalThis.document;
    globalThis.document={createElementNS:(_ns,tag)=>({
        tag, attributes:{}, children:[], setAttribute(k,v){this.attributes[k]=v;}, append(node){this.children.push(node);}
    })};
    try{
        const svg=cutinPortrait(faces[0]);
        assert.equal(svg.attributes.preserveAspectRatio,'xMidYMid meet');
        assert.equal(svg.children[0].attributes.height,'210');
        assert.equal(svg.children.length,1+faces[0].eyes.length);
    }finally{globalThis.document=original;}
});

test('five-card legacy role joins cut-in flow, but singles do not',()=>{
    const cards=[1,2,3,4,5].map(num=>({id:String(num),num,major:false,suit:'wand'}));
    const event={role:{kind:'royal',rank:8,tb:[5]},cards};
    const plan=makeRoleJuice(event,cards);
    assert.equal(plan.beats.length,5);
    assert.equal(makeRoleJuice(event,cards.slice(0,1)),null);
    const borrowed=cards[0], own=cards.slice(1);
    const call=makeRoleJuice({...event,cards:own},cards,borrowed);
    assert.equal(call.borrowed.card,borrowed);
    assert.ok(call.borrowed.delay>Math.max(...call.own.map(x=>x.delay)));
});

test('role timeline holds, plays the cut-in, then launches the cards',async()=>{
    const events=[], face={src:'avatar.webp'};
    let startCutin, endCutin;
    const fx={
        untilRoleReady:start=>new Promise(start),
        after(at,barrier,go){ assert.equal(at,420); assert.equal(barrier,'previous sweep'); startCutin=go; },
        roleCutin(portrait,go){ assert.equal(portrait,face); events.push('cut-in'); endCutin=go; },
    };
    const ready=startRoleLanding(fx,{at:420,sweepBefore:'previous sweep',face,live:()=>true,
        launch(finish){events.push('landing'); finish();}});
    assert.deepEqual(events,[]);
    startCutin();
    assert.deepEqual(events,['cut-in']);
    endCutin();
    await ready;
    assert.deepEqual(events,['cut-in','landing']);
});

test('detached cards during a cut-in do not launch and release the presentation gate',async()=>{
    let cutinDone, connected=true;
    const fx={
        untilRoleReady:start=>new Promise(start),
        after(_at,_barrier,run){run();},
        roleCutin(_face,done){cutinDone=done;},
    };
    const ready=startRoleLanding(fx,{at:0,face:null,live:()=>connected,launch:()=>assert.fail('old cards must not land')});
    connected=false;
    cutinDone();
    await ready;
});

test('human plays use a bounded varying hold but CPU already used the normal think delay',()=>{
    const avoid=()=>assert.fail('do not randomize CPUs twice');
    assert.equal(roleAnticipationMs(true,avoid),0);
    assert.equal(roleAnticipationMs(false,()=>0),240);
    assert.equal(roleAnticipationMs(false,()=>0.999),520);
});
