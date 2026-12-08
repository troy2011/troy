import test from 'node:test';
import assert from 'node:assert/strict';
import {firstCpuCardLesson, readCpuCardLessons, rememberCpuCardLesson} from '../public/js/kingdomTable/cpuCardCoach.js';
const card=(num,major)=>({id:`${major?'major':'cup'}-${num}`,num,major});
const play=(num,major=false,kind='normal')=>({type:'play',kind,cards:[card(num,major)]});

test('first white card can teach its own effect without waiting for a repeat',()=>{
    const seen=new Set();
    const lesson=firstCpuCardLesson([play(11,true)],seen,'limited');
    assert.equal(lesson.id,'white');
    assert.equal(lesson.copy[0].split('\n')[0],'このルールでは、中央の白札は奪えません。');
    assert.equal(lesson.also,'major-11');
    assert.match(lesson.copy[0],/11 正義/);
    rememberCpuCardLesson(seen,lesson.id);
    assert.equal(firstCpuCardLesson([play(11,true)],seen,'limited').id,'major-11');
    assert.equal(firstCpuCardLesson([play(20,true)],seen,'standard').id,'white-full');
    assert.match(firstCpuCardLesson([play(2,true)],seen,'standard').copy[0],/ザ・ワールド/);
    rememberCpuCardLesson(seen,'white-full');
    assert.equal(firstCpuCardLesson([play(17,true)],seen,'standard').id,'major-16-19');
    assert.equal(firstCpuCardLesson([play(20,true)],seen,'standard').id,'major-20');
});

test('effect hints are once per rule and pause only an active CPU table',()=>{
    const seen = new Set();
    assert.equal(firstCpuCardLesson([play(13)],seen,'beginner',{cpu:false}),null);
    assert.equal(firstCpuCardLesson([play(13)],seen,'beginner',{playing:false}),null);
    assert.equal(firstCpuCardLesson([play(13,false,'role')],seen,'beginner'),null);
    assert.equal(firstCpuCardLesson([{type:'start',cards:[card(5,false)]}],seen,'beginner'),null);
    const lesson=firstCpuCardLesson([play(13)],seen,'beginner');
    assert.equal(lesson.id,'minor-13');
    const storage=new Map();
    const api={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)};
    rememberCpuCardLesson(seen,lesson.id,api);
    assert.equal(firstCpuCardLesson([play(14)],readCpuCardLessons(api),'beginner'),null);
    assert.equal(firstCpuCardLesson([play(8)],seen,'beginner').id,'minor-8');
    assert.deepEqual([...readCpuCardLessons({getItem(){throw Error()}})],[]);
});

test('16–19 share one lesson, with the same text even during reversed ranks', ()=>{
    for(const first of [16,17,18,19]){
        const seen=new Set(['white-full']);
        const normal=firstCpuCardLesson([play(first,true)],seen,'standard');
        const back=firstCpuCardLesson([play(first,true)],seen,'standard',{back:true});
        assert.equal(normal.id,'major-16-19');
        assert.equal(normal.card,'major-'+first);
        assert.match(normal.copy[0],/16〜19.*どちらの色としても使える.*同じ色のA/);
        assert.doesNotMatch(normal.copy[0],/通常時|逆転中|には返せない/);
        assert.deepEqual(back,normal);
        rememberCpuCardLesson(seen,normal.id);
        for(const num of [16,17,18,19]) assert.equal(firstCpuCardLesson([play(num,true)],seen,'standard'),null);
    }
});

test('an old individual explanation counts as having seen the shared explanation',()=>{
    const seen=new Set(['white-full','major-17']);
    assert.equal(firstCpuCardLesson([play(19,true)],seen,'standard'),null);
});

test('white intro does not teach an individual effect for a five-card play',()=>{
    const lesson=firstCpuCardLesson([play(17,true,'role')],new Set(),'standard');
    assert.equal(lesson.id,'white-full');
    assert.equal(lesson.also,undefined);
    assert.doesNotMatch(lesson.copy[0],/同じ色のA/);
});

test('beginner copy distinguishes small and Major 14, Judgement, and World from the World role',()=>{
    const seen=new Set(['white-full']);
    assert.match(firstCpuCardLesson([play(14)],seen,'standard').copy[0],/小札13・14.*同じ色/);
    assert.match(firstCpuCardLesson([play(14,true)],seen,'standard').copy[0],/節制.*解除/);
    assert.match(firstCpuCardLesson([play(20,true)],seen,'standard').copy[0],/強弱を逆.*場を流した人.*他の人の捨て札.*1枚/);
    assert.match(firstCpuCardLesson([play(21,true)],seen,'standard').copy[0],/強弱が逆転していなければ.*白札1枚.*すぐ場を流/);
    assert.match(firstCpuCardLesson([play(13,true)],seen,'standard').copy[0],/最も強い1枚.*最後の1枚は除く/);
});

test('player rating 1200 suppresses white introductions and individual Major tips, but leaves Minor tips',()=>{
    for(const rating of [1200,1201,1800]){
        for(const seen of [new Set(),new Set(['white-full','white'])]){
            const before=[...seen];
            assert.equal(firstCpuCardLesson([play(17,true)],seen,'standard',{playerRating:rating}),null);
            assert.equal(firstCpuCardLesson([play(11,true),play(8)],seen,'standard',{playerRating:rating}).id,'minor-8');
            assert.deepEqual([...seen],before);
        }
    }
});

test('a later match at 1199 can still show unseen Major tips, but never repeats seen ones',()=>{
    const seen=new Set();
    assert.equal(firstCpuCardLesson([play(11,true)],seen,'standard',{playerRating:1200}),null);
    const lesson=firstCpuCardLesson([play(11,true)],seen,'limited',{playerRating:1199});
    assert.equal(lesson.id,'white'); assert.equal(lesson.also,'major-11');
    rememberCpuCardLesson(seen,lesson.id);
    rememberCpuCardLesson(seen,lesson.also);
    assert.equal(firstCpuCardLesson([play(11,true)],seen,'limited',{playerRating:1199}),null);
    assert.equal(firstCpuCardLesson([play(14,true)],seen,'limited',{playerRating:1199}).id,'major-14');
});

test('the beginner wording names the Joker and every color, without a single-card caveat for Devil',()=>{
    const seen=new Set(['white-full']);
    assert.match(firstCpuCardLesson([play(0,true)],seen,'standard').copy[0],/愚者.*ジョーカー/);
    assert.match(firstCpuCardLesson([play(1,true)],seen,'standard').copy[0],/魔術師.*すべての色を持つ/);
    const devil=firstCpuCardLesson([play(15,true)],seen,'standard').copy[0];
    assert.match(devil,/全員がパス.*2人以上.*1枚ずつ交換/);
    assert.doesNotMatch(devil,/1枚で出/);
});
