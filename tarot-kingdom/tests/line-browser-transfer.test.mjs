import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { handleLineBrowserTransfer, resolveLineBrowserProfile } from '../server/line-browser-transfer.mjs';
import { handleApi } from '../server/api.mjs';
import { createGuestSession, readGuestIdentity } from '../server/guest-session.mjs';

const origin='https://tarot.example.test', now=1796976300000;
const line={id:'troy:line:'+'A'.repeat(43),provider:'line'};
const otherLine={id:'troy:line:'+'B'.repeat(43),provider:'line'};
function fixture(t){
  const local=new DatabaseSync(':memory:');t.after(()=>local.close());
  for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())
    local.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
  const db={prepare(sql){return {bind(...params){
    const st=local.prepare(sql);
    const args=sql.includes('?1')?[Object.fromEntries(params.map((v,i)=>['?'+(i+1),v]))]:params;
    return {async first(){return st.get(...args);},async run(){return {meta:{changes:Number(st.run(...args).changes)}};},
      async all(){return {results:st.all(...args)};}};
  }}}};
  const req=(path,opts)=>new Request(origin+path,opts);
  const call=async (line,browser,{proof=null,at=now,target=origin,overwrite=false}={})=>{
    const result=await handleLineBrowserTransfer(req('/api/line-browser-transfer',proof!==null?{method:'POST',headers:{origin:target,'X-KT-Link-Confirmation':proof,...(overwrite?{'X-KT-Link-Intent':'overwrite'}:{})}}:{}),db,line,browser,at);
    return {status:result.status,...await result.json()};
  };
  const guest=async ()=>{
    const res=await createGuestSession(req('/api/guest-session',{method:'POST',headers:{origin}}),db,null);
    const cookie=res.headers.get('set-cookie').split(';')[0];
    return readGuestIdentity(req('/',{headers:{cookie}}),db,{browserLinks:true});
  };
  return {local,db,req,call,guest};
}
test('explicit linking keeps the same browser player, inventory, and activity on both credentials',async t=>{
  const f=fixture(t), browser=await f.guest(), id=browser.id;
  f.local.prepare("UPDATE profiles SET name='海のミナ',rating=1427,games=9 WHERE user_id=?").run(id);
  f.local.prepare('INSERT INTO avatar_wallets(user_id,gold) VALUES (?,320)').run(id);
  f.local.prepare("INSERT INTO rating_results(code,user_id,previous,rating) VALUES ('123456',?,1420,1427)").run(id);
  f.local.prepare("INSERT INTO ship_ownership(user_id,ship_id,mutation,applied) VALUES (?,'ranger','owned-fixture',1)").run(id);
  const p=await f.call(line,browser);
  assert.deepEqual({...p,confirmation:null},{status:200,profile:{name:'海のミナ',rating:1427,games:9},confirmation:null});
  assert.equal((await resolveLineBrowserProfile(f.db,line)).id,line.id);
  assert.equal((await f.call(line,browser,{proof:p.confirmation})).linked,true);
  const identity=await resolveLineBrowserProfile(f.db,line);
  assert.deepEqual(identity,{id,provider:'line',linkedBrowser:true});
  assert.deepEqual(await f.call(line,browser,{proof:p.confirmation}),{status:200,linked:true});
  for(const as of [identity,browser]){
    const me=await (await handleApi(f.req('/api/me'),f.db,{identity:as,guestAvailable:true})).json();
    assert.equal(me.user.name,'海のミナ');assert.equal(me.user.rating,1427);assert.equal(me.user.games,9);
    const wallet=await (await handleApi(f.req('/api/avatar-shop'),f.db,{identity:as,guestAvailable:true})).json();
    assert.equal(wallet.gold,320);
    const ships=await (await handleApi(f.req('/api/ship-shop'),f.db,{identity:as,guestAvailable:true})).json();
    assert.ok(ships.ownedShipIds.includes('ranger'));
  }
  assert.equal(f.local.prepare('SELECT COUNT(*) n FROM profiles').get().n,1);
  assert.equal(f.local.prepare('SELECT COUNT(*) n FROM rating_results').get().n,1);
  assert.throws(()=>f.local.prepare('INSERT INTO active_players VALUES (?,?)').run(line.id,'111111'),/line_link_refresh_required/);
});
test('only both current credentials and a fresh matching confirmation can link',async t=>{
  const f=fixture(t), source=await f.guest(), different=await f.guest();
  const p=await f.call(line,source);
  assert.equal((await f.call(null,source,{proof:p.confirmation})).error,'line_required');
  assert.equal((await f.call(line,null,{proof:p.confirmation})).error,'browser_required');
  assert.equal((await f.call(line,{...different,id:source.id},{proof:p.confirmation})).error,'original_browser_required');
  assert.equal((await f.call(line,source,{proof:p.confirmation,target:'https://not-this-site.test'})).status,403);
  assert.equal((await f.call(line,different,{proof:p.confirmation})).error,'confirm_again');
  assert.equal((await f.call(otherLine,source,{proof:p.confirmation})).error,'confirm_again');
  assert.equal((await f.call(line,source,{proof:p.confirmation,at:now+180_000})).error,'confirm_again');
  assert.equal(f.local.prepare('SELECT COUNT(*) n FROM line_browser_links').get().n,0);
});
test('a blank preview cannot approve an overwrite; active matches and prior links are blocked',async t=>{
  const f=fixture(t), source=await f.guest();
  const first=await f.call(line,source),second=await f.call(otherLine,source);
  f.local.prepare('INSERT INTO active_players VALUES (?,?)').run(source.id,'123456');
  assert.equal((await f.call(line,source,{proof:first.confirmation})).error,'active_match');
  f.local.prepare('DELETE FROM active_players').run();
  f.local.prepare("INSERT INTO profiles(user_id,name,rating,games) VALUES (?,'LINE player',1100,2)").run(line.id);
  assert.equal((await f.call(line,source,{proof:first.confirmation})).error,'confirm_again');
  assert.equal(f.local.prepare('SELECT rating FROM profiles WHERE user_id=?').get(line.id).rating,1100);
  assert.equal((await f.call(otherLine,source,{proof:second.confirmation})).linked,true);
  const fresh={id:'troy:line:'+'C'.repeat(43),provider:'line'};
  assert.equal((await f.call(fresh,source)).error,'browser_already_linked');
});
test('an intentional import preview never starts separate LINE data or consumes a referral',async t=>{
  const f=fixture(t), browser=await f.guest();
  const res=await handleApi(f.req('/api/me?line-import=1'),f.db,{
    identity:line,lineAvailable:true,guestAvailable:true,referralMode:'on',readReferralGuest:()=>assert.fail('must not move referral')
  });
  assert.equal(res.status,200);
  const me=await res.json();assert.equal(me.authProvider,'line');assert.equal(me.referralSharing,undefined);
  assert.equal(f.local.prepare('SELECT 1 FROM profiles WHERE user_id=?').get(line.id),undefined);
  assert.equal((await f.call(line,browser)).status,200);
});

test('existing LINE data requires its own named overwrite confirmation and is not merged or deleted',async t=>{
  const f=fixture(t), src=await f.guest(), other=await f.guest();
  f.local.prepare("UPDATE profiles SET name='ミナ',rating=1427,games=9 WHERE user_id=?").run(src.id);
  f.local.prepare("INSERT INTO profiles(user_id,name,rating,games) VALUES (?,'太郎',1180,5)").run(line.id);
  f.local.prepare('INSERT INTO avatar_wallets(user_id,gold) VALUES (?,?),(?,?)').run(line.id,55,src.id,320);
  const p=await f.call(line,src);
  assert.deepEqual(p.replace,{name:'太郎',rating:1180,games:5,points:55});
  assert.equal(p.profile.name,'ミナ');
  assert.equal((await f.call(line,src,{proof:p.confirmation})).error,'confirm_again');
  assert.equal((await f.call(line,other,{proof:p.confirmation,overwrite:true})).error,'confirm_again');
  assert.equal((await resolveLineBrowserProfile(f.db,line)).id,line.id);
  f.local.prepare('UPDATE avatar_wallets SET gold=56 WHERE user_id=?').run(line.id);
  assert.equal((await f.call(line,src,{proof:p.confirmation,overwrite:true})).error,'confirm_again');
  const fresh=await f.call(line,src);
  f.local.prepare('INSERT INTO active_players VALUES (?,?)').run(line.id,'123456');
  assert.equal((await f.call(line,src,{proof:fresh.confirmation,overwrite:true})).error,'active_match');
  f.local.prepare('DELETE FROM active_players').run();
  assert.equal((await f.call(line,src,{proof:fresh.confirmation,overwrite:true})).linked,true);
  assert.equal((await resolveLineBrowserProfile(f.db,line)).id,src.id);
  assert.equal(f.local.prepare('SELECT gold FROM avatar_wallets WHERE user_id=?').get(line.id).gold,56);
  assert.equal(f.local.prepare('SELECT gold FROM avatar_wallets WHERE user_id=?').get(src.id).gold,320);
  assert.equal((await f.call(line,other,{proof:fresh.confirmation,overwrite:true})).error,'line_has_data');
});
