import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync,readdirSync } from 'node:fs';
import { createGuestSession,readGuestIdentity } from '../server/guest-session.mjs';
import { handleGuestTransfer } from '../server/guest-transfer.mjs';

const origin='https://tarot.test', clock=1_820_000_000_000;
function fixture(){
  const local=new DatabaseSync(':memory:');
  for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())
    local.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
  const db={prepare(sql){return {bind(...params){
    // D1 accepts indexed positional placeholders. The Node SQLite fixture
    // expects numbered placeholders as named parameters.
    const stmt=local.prepare(sql);
    const args=sql.includes('?1')?[Object.fromEntries(params.map((v,i)=>['?'+(i+1),v]))]:params;
    return {async first(){return stmt.get(...args);},async run(){return {meta:{changes:Number(stmt.run(...args).changes)}};}};
  }};}};
  const post=(op,cookie,data,src=origin)=>new Request(origin+'/api/guest-transfer/'+op,
    {method:'POST',headers:{origin:src,...(cookie?{cookie}:{})},...(data?{body:JSON.stringify(data)}:{})});
  const read=cookie=>readGuestIdentity(new Request(origin,{headers:{cookie}}),db,{browserLinks:true});
  const newGuest=async()=>{
    const res=await createGuestSession(post('session'),db,null);
    return res.headers.get('set-cookie').split(';')[0];
  };
  const call=async(op,cookie,data,now=clock,src=origin,identity)=>handleGuestTransfer(post(op,cookie,data,src),db,identity??await read(cookie),now);
  const issue=async(cookie,now=clock)=>{
    const res=await call('issue',cookie,undefined,now);
    assert.equal(res.status,201);
    assert.equal(res.headers.get('cache-control'),'no-store');
    const details=await res.json();
    assert.equal(details.validForSeconds,600);
    assert.match(details.code,/^[2-9A-HJ-NP-Z]{4}(?:-[2-9A-HJ-NP-Z]{4}){3}$/);
    return details.code;
  };
  return {local,newGuest,read,call,issue};
}
test('transfer links the receiving browser to the original profile, preserves the original and is atomic across receivers',async()=>{
  const f=fixture();
  try{
    const [original,b,c]=await Promise.all([f.newGuest(),f.newGuest(),f.newGuest()]);
    const {id}=await f.read(original);
    // The free historical grant alone is not activity on a receiving browser.
    f.local.exec(readFileSync(new URL('../drizzle/0008_nameless_starter.sql',import.meta.url),'utf8'));
    f.local.prepare('UPDATE profiles SET games=8,rating=1234 WHERE user_id=?').run(id);
    f.local.prepare('INSERT INTO avatar_wallets(user_id,gold) VALUES(?,123)').run(id);
    const code=await f.issue(original);
    const [one,two]=await Promise.all([f.call('receive',b,{code:' '+code.toLowerCase().replaceAll('-',' ')+' '}),f.call('receive',c,{code})]);
    assert.deepEqual([one.status,two.status].sort(),[200,409]);
    const winner=one.ok?b:c, loser=one.ok?c:b;
    assert.equal((await f.read(winner)).id,id);
    assert.equal((await f.read(original)).id,id);
    assert.notEqual((await f.read(loser)).id,id);
    assert.equal((await f.call('receive',winner,{code})).status,200);
    assert.equal((await f.call('receive',await f.newGuest(),{code})).status,409);
    assert.equal(f.local.prepare('SELECT games FROM profiles WHERE user_id=?').get(id).games,8);
    assert.equal(f.local.prepare('SELECT gold FROM avatar_wallets WHERE user_id=?').get(id).gold,123);
    const next=await f.issue(winner,clock+1000);
    assert.equal((await f.call('receive',loser,{code:next},clock+1001)).status,200);
    assert.equal((await f.read(loser)).id,id);
  } finally {f.local.close();}
});
test('new, cancelled, expired and incorrect codes, non-guest requests, and untrusted origins are handled safely',async()=>{
  const f=fixture();
  try{
    const a=await f.newGuest(), b=await f.newGuest();
    const first=await f.issue(a), second=await f.issue(a,clock+1000);
    assert.equal((await f.call('receive',b,{code:first},clock+2000)).status,409);
    assert.equal((await f.call('receive',b,{code:second},clock+601000)).status,409);
    assert.equal((await f.call('receive',b,{code:'0000'})).status,400);
    const third=await f.issue(a,clock+3000);
    assert.equal((await f.call('receive',b,{code:third},clock+4000,'https://elsewhere.test')).status,403);
    assert.equal((await f.call('receive',b,{code:third},clock+4000,origin,{provider:'chatgpt',id:'old-account'})).status,403);
    assert.equal((await f.call('cancel',a,undefined,clock+5000)).status,200);
    assert.equal((await f.call('receive',b,{code:third},clock+5001)).status,409);
    assert.equal(f.local.prepare('SELECT COUNT(*) AS n FROM guest_browser_links').get().n,0);
  } finally{f.local.close();}
});
test('destination records are not overwritten and in-progress rooms block linking on either side',async()=>{
  const f=fixture();
  try{
    const [a,b,c]=await Promise.all([f.newGuest(),f.newGuest(),f.newGuest()]);
    const from=(await f.read(a)).id, saved=(await f.read(b)).id;
    f.local.prepare('INSERT INTO card_back_ownership(user_id,card_back_id,mutation,applied) VALUES(?,?,?,1)').run(saved,'ocean','fixture');
    const code=await f.issue(a);
    const existing=await f.call('receive',b,{code});
    assert.equal(existing.status,409);
    assert.equal((await existing.json()).error,'receiver_has_data');
    assert.equal((await f.read(b)).id,saved);
    f.local.prepare('INSERT INTO active_players(user_id,code) VALUES(?,?)').run(from,'123456');
    assert.equal((await f.call('issue',a)).status,409);
    assert.equal((await f.call('receive',c,{code})).status,409);
    f.local.prepare('DELETE FROM active_players WHERE user_id=?').run(from);
    const dest=(await f.read(c)).id;
    f.local.prepare('INSERT INTO active_players(user_id,code) VALUES(?,?)').run(dest,'234567');
    assert.equal((await f.call('receive',c,{code})).status,409);
    f.local.prepare('DELETE FROM active_players WHERE user_id=?').run(dest);
    assert.equal((await f.call('receive',c,{code})).status,200);
  } finally{f.local.close();}
});
