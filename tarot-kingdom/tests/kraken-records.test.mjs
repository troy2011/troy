import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import {
    hasKrakenEncounter,countKrakenDefeats,appendKrakenStartStatement,appendKrakenDefeatStatement,
} from '../server/kraken-records.mjs';
import { cleanFlagId,equipFlag,flagIdFor } from '../server/flag-loadout.mjs';
import { readGuestIdentity } from '../server/guest-session.mjs';
import { roleFlags,collectibleFlags,krakenSlayerFlag,flagProgress } from '../public/js/kingdomTable/roleFlags.js';
import { findFlag,practiceFlag,savePracticeFlag } from '../public/js/kingdomTable/flagPresentation.js';

function dbFixture(t, {ledger=true}={}) {
    const sql=new DatabaseSync(':memory:');
    t.after(()=>sql.close());
    for(const name of ['0000_zippy_whirlwind','0009_flag_loadouts',...(ledger?['0010_kraken_encounters','0011_crimson_kraken_encounters']:[])])
        sql.exec(readFileSync(new URL('../drizzle/'+name+'.sql',import.meta.url),'utf8'));
    return {sql,prepare(query){
        return {bind(...args){return {
            first:async()=>sql.prepare(query).get(...args)??null,
            run:()=>sql.prepare(query).run(...args),
        };}};
    }};
}
function batch(db, fn, fail=false) {
    const parts=[];
    fn(parts);
    db.sql.exec('BEGIN');
    try {
        const counts=parts.map(p=>Number(p.run().changes));
        if(fail)throw Error('batch rollback');
        db.sql.exec('COMMIT');
        return counts;
    }catch(e){
        db.sql.exec('ROLLBACK');
        throw e;
    }
}
const entry=(code,mutation,userId='captain')=>({userId,code,mutation});
function saveRoom(db,code,mutation,{userId='captain',status='playing',over=status==='finished',chips=[1300,900,800],forfeited=false,kraken=true,crimsonKraken=false}={}) {
    const state=JSON.stringify({owner:userId,status,forfeited,kraken,crimsonKraken,members:[{id:userId},{id:null},{id:null}],match:{over,chips}});
    db.sql.prepare('INSERT INTO rooms(code,revision,mutation,state,updated_at) VALUES (?,0,?,?,0) ON CONFLICT(code) DO UPDATE SET state=excluded.state,mutation=excluded.mutation,revision=revision+1')
      .run(code,mutation,state);
}
const start=(db,e)=>batch(db,parts=>appendKrakenStartStatement(parts,db,e))[0];
const defeat=(db,e)=>batch(db,parts=>appendKrakenDefeatStatement(parts,db,e))[0];

test('guaranteed appearance is remembered on committed start, not on a failed or stale batch',async(t)=>{
    const db=dbFixture(t),e=entry('a','started');
    saveRoom(db,'a','waiting',{status:'waiting'});
    assert.equal(start(db,entry('a','waiting')),0);
    saveRoom(db,'ordinary','start',{kraken:false});
    assert.equal(start(db,entry('ordinary','start')),0);
    saveRoom(db,'a','started');
    assert.equal(start(db,entry('a','old-mutation')),0);
    assert.equal(start(db,entry('a','started','outsider')),0);
    assert.equal(await hasKrakenEncounter(db,'captain'),false);
    assert.throws(()=>batch(db,parts=>appendKrakenStartStatement(parts,db,e),true),/batch rollback/);
    assert.equal(await hasKrakenEncounter(db,'captain'),false);
    assert.equal(start(db,e),1);
    assert.equal(start(db,e),0);
    assert.equal(await hasKrakenEncounter(db,'captain'),true);
    assert.equal(await countKrakenDefeats(db,'captain'),0);
    assert.equal(await hasKrakenEncounter(db,'outsider'),false);
});

test('one receipt per all-natural sole-first ending, never ties, losses or forfeits',async(t)=>{
    const db=dbFixture(t);
    for(const [code,outcome,count] of [
        ['win',{status:'finished'},1],
        ['tie',{status:'finished',chips:[1200,1200,600]},0],
        ['loss',{status:'finished',chips:[900,1300,800]},0],
        ['forfeit',{status:'finished',forfeited:true},0],
        ['stopped',{status:'cancelled',forfeited:true},0],
        ['not-done',{status:'finished',over:false},0],
        ['not-a-boss',{status:'finished',kraken:false},0],
    ]){
        saveRoom(db,code,'started');
        assert.equal(start(db,entry(code,'started')),1);
        assert.equal(defeat(db,entry(code,'started')),0,'must be finished');
        saveRoom(db,code,'finish',outcome);
        assert.equal(defeat(db,entry(code,'started')),0,'stale writer');
        assert.equal(defeat(db,entry(code,'finish')),count,code);
        assert.equal(defeat(db,entry(code,'finish')),0,'retry');
    }
    saveRoom(db,'no-encounter','finish',{status:'finished'});
    assert.equal(defeat(db,entry('no-encounter','finish')),0);
    saveRoom(db,'instant','finish',{status:'finished'});
    assert.throws(()=>batch(db,parts=>{
        appendKrakenStartStatement(parts,db,entry('instant','finish'));
        appendKrakenDefeatStatement(parts,db,entry('instant','finish'));
    },true),/batch rollback/);
    assert.equal(await countKrakenDefeats(db,'captain'),1);
    assert.deepEqual(batch(db,parts=>{
        appendKrakenStartStatement(parts,db,entry('instant','finish'));
        appendKrakenDefeatStatement(parts,db,entry('instant','finish'));
    }),[1,1]);
    assert.equal(await countKrakenDefeats(db,'captain'),2);
    assert.equal(await countKrakenDefeats(db,'outsider'),0);
});

test('the dedicated flag is recognized publicly but requires the server ledger for equipment',async(t)=>{
    const db=dbFixture(t), id=krakenSlayerFlag.id;
    saveRoom(db,'boss','start');
    const e=entry('boss','start');
    assert.equal(start(db,e),1);
    assert.equal(cleanFlagId(id),id);
    assert.deepEqual(await equipFlag(db,e.userId,id),{error:409},'encounter only');
    assert.equal(await flagIdFor(db,e.userId),null,'not the default');
    saveRoom(db,'boss','finish',{status:'finished'});
    assert.equal(defeat(db,entry('boss','finish')),1);
    assert.deepEqual(await equipFlag(db,'outsider',id),{error:409});
    assert.equal(await flagIdFor(db,e.userId),null,'not automatically equipped');
    assert.deepEqual(await equipFlag(db,e.userId,id),{flagId:id});
    assert.equal(await flagIdFor(db,e.userId),id);
    assert.deepEqual(await equipFlag(db,e.userId,null),{flagId:null});
    assert.equal(collectibleFlags.filter(flag=>!flag.secret).length,roleFlags.length+1);
    assert.ok(collectibleFlags.includes(krakenSlayerFlag));
    assert.ok(!roleFlags.includes(krakenSlayerFlag));
    assert.equal(findFlag(id).image,'/assets/tarot-kingdom-table/role-flags-v1/kraken-slayer-v2.webp');
    assert.equal(flagProgress(krakenSlayerFlag,{[id]:999},{cpu:{[id]:999},krakenDefeats:0}).unlocked,false);
    assert.equal(flagProgress(krakenSlayerFlag,{},{krakenDefeats:1}).unlocked,true);
    assert.equal(flagProgress(krakenSlayerFlag,{},{krakenDefeats:'1'}).known,false);
    globalThis.localStorage={ getItem:()=>id, setItem:()=>assert.fail('not a browser-local unlock') };
    try {
        assert.equal(savePracticeFlag(id),false);
        assert.equal(practiceFlag(),null);
    } finally { delete globalThis.localStorage; }
});

test('linked guest browsers retain the original profile defeat count and equipment rights',async(t)=>{
    const db=dbFixture(t), token='a'.repeat(64), profile='original-guest';
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
    const linkedSession='tarot:guest:'+digest;
    db.sql.exec('CREATE TABLE guest_browser_links(session_id TEXT PRIMARY KEY,user_id TEXT NOT NULL)');
    db.sql.prepare('INSERT INTO guest_browser_links VALUES(?,?)').run(linkedSession,profile);
    saveRoom(db,'a','start',{userId:profile});
    assert.equal(start(db,entry('a','start',profile)),1);
    saveRoom(db,'a','finish',{userId:profile,status:'finished'});
    assert.equal(defeat(db,entry('a','finish',profile)),1);
    const request=new Request('https://game.test/api/me',{headers:{cookie:'__Host-kt-guest='+token}});
    const identity=await readGuestIdentity(request,db,{browserLinks:true});
    assert.equal(identity.id,profile);
    assert.equal(await hasKrakenEncounter(db,identity.id),true);
    assert.equal(await countKrakenDefeats(db,identity.id),1);
    assert.equal(await countKrakenDefeats(db,linkedSession),0);
    assert.deepEqual(await equipFlag(db,identity.id,krakenSlayerFlag.id),{flagId:krakenSlayerFlag.id});
});

test('only the pre-migration account count read is soft; starts and unrelated storage failures surface',async(t)=>{
    const db=dbFixture(t,{ledger:false});
    assert.equal(await countKrakenDefeats(db,'captain'),0);
    await assert.rejects(hasKrakenEncounter(db,'captain'),/no such table: kraken_encounters/);
    await assert.rejects(countKrakenDefeats({prepare(){throw Error('no such table: other_kraken_encounters');}},'captain'),/other_kraken/);
    await assert.rejects(countKrakenDefeats({prepare(){throw Error('5: database is locked');}},'captain'),/database is locked/);
    assert.equal(await countKrakenDefeats({prepare(){throw Error('D1_ERROR: no such table: kraken_encounters: SQLITE_ERROR');}},'captain'),0);
});

test('Crimson victories use an independent one-use receipt, variant check and sole-first test',async t=>{
    const db=dbFixture(t);
    for(const [code,outcome,win] of [
      ['red-win',{},1],['red-tie',{chips:[1200,1200,900,800]},0],
      ['red-loss',{chips:[900,1200,800,800]},0],['red-quit',{forfeited:true},0],
    ]) {
      saveRoom(db,code,'start',{crimsonKraken:true});
      const red={...entry(code,'start'),crimson:true};
      assert.equal(start(db,{...red,crimson:false}),0);
      assert.equal(start(db,red),1);
      saveRoom(db,code,'end',{status:'finished',crimsonKraken:true,...outcome});
      assert.equal(defeat(db,red),0);
      red.mutation='end';
      assert.equal(defeat(db,red),win);
      assert.equal(defeat(db,red),0);
    }
    assert.equal(await countKrakenDefeats(db,'captain'),0);
    assert.equal(await countKrakenDefeats(db,'captain',true),1);
    assert.deepEqual(await equipFlag(db,'captain','kraken-slayer'),{error:409});
    assert.deepEqual(await equipFlag(db,'captain','crimson-kraken-slayer'),{flagId:'crimson-kraken-slayer'});
});

test('0011 compatibility view preserves ordinary awards, recognizes only verifiable old Crimson receipts, and bridges old-worker writes',async t=>{
    const db=dbFixture(t,{ledger:false});
    const load=name=>readFileSync(new URL('../drizzle/'+name+'.sql',import.meta.url),'utf8');
    db.sql.exec(load('0010_kraken_encounters'));
    const legacy=(code,defeated,owner='captain')=>db.sql.prepare('INSERT INTO kraken_encounters VALUES(?,?,?)').run(owner,code,defeated);
    for(const code of ['old-red','old-normal','unknown','wrong-owner','old-red-started']) {
      if(code!=='unknown')saveRoom(db,code,'prev',{userId:code==='wrong-owner'?'not-captain':'captain',
          status:code==='old-red-started'?'playing':'finished',crimsonKraken:code!=='old-normal'});
      legacy(code,code==='old-red-started'?0:1);
    }
    const migrate=()=>db.sql.exec(load('0011_crimson_kraken_encounters'));
    migrate();migrate();
    assert.deepEqual(db.sql.prepare('SELECT code,defeated FROM crimson_kraken_history ORDER BY code').all().map(x=>[x.code,x.defeated]),[['old-red',1],['old-red-started',0]]);
    assert.equal(db.sql.prepare('SELECT count(*) AS n FROM crimson_kraken_encounters').get().n,0,'no bulk write');
    assert.equal(await countKrakenDefeats(db,'captain'),4);
    assert.equal(await countKrakenDefeats(db,'captain',true),1);
    db.sql.prepare('DELETE FROM rooms WHERE code=?').run('old-red');
    assert.equal(await countKrakenDefeats(db,'captain',true),1,'cleaning room history preserves credit');
    saveRoom(db,'old-red-started','play',{status:'finished',crimsonKraken:true});
    assert.equal(defeat(db,{...entry('old-red-started','play'),crimson:true}),1);
    saveRoom(db,'draining-worker','old',{crimsonKraken:true});
    legacy('draining-worker',0);
    db.sql.prepare('UPDATE kraken_encounters SET defeated=1 WHERE code=?').run('draining-worker');
    assert.equal(await countKrakenDefeats(db,'captain',true),3);
    migrate();
    assert.equal(await countKrakenDefeats(db,'captain',true),3);
});
