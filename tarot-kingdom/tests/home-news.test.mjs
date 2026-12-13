import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleHomeNews} from '../server/home-news.mjs';

const origin='https://tarot.example.test';
const editorId='troy:line:'+'A'.repeat(43);
const editor={identity:{id:editorId,provider:'line'},editorId};
const input={mode:'custom',ja:'  港へ\n集まれ！  ',en:'Gather at the harbor!'};
const news={mode:'custom',ja:'港へ 集まれ！',en:'Gather at the harbor!'};
const path='/api/home-news', settings=path+'/editor';
const get=(p=path)=>new Request(origin+p);
const put=(body=input,url=origin,p=settings)=>new Request(origin+p,{
  method:'PUT',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify(body),
});
function fixture(t) {
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../drizzle/0033_home_news.sql',import.meta.url),'utf8'));
  return {prepare(sql){
    const statement=db.prepare(sql);
    return {first:async()=>statement.get(),bind:(...args)=>({run:async()=>statement.run(...args)})};
  }};
}
test('an editor can replace or clear the home news without a build or player record',async t=>{
  const db=fixture(t);
  assert.deepEqual(await (await handleHomeNews(get(),db)).json(),{mode:'automatic'});
  assert.deepEqual(await (await handleHomeNews(put(),db,editor)).json(),news);
  const next=await handleHomeNews(get(),db);
  assert.equal(next.headers.get('cache-control'),'no-store');
  assert.deepEqual(await next.json(),news);
  assert.deepEqual(await (await handleHomeNews(put({mode:'off'}),db,editor)).json(),{mode:'off'});
  assert.deepEqual(await (await handleHomeNews(get(),db)).json(),{mode:'off'});
  assert.deepEqual(await (await handleHomeNews(put({mode:'automatic'}),db,editor)).json(),{mode:'automatic'});
});
test('only the configured LINE identity can write, and only from the game origin',async t=>{
  const db=fixture(t);
  for (const opts of [{}, {identity:editor.identity}, {editorId},
    {editorId,identity:{id:editorId,provider:'chatgpt'}},
    {editorId,identity:{id:'troy:line:'+'B'.repeat(43),provider:'line'}},
    {editorId,identity:{id:'tarot:guest:shared',provider:'line',linkedBrowser:true}}]) {
    assert.equal((await handleHomeNews(put(),db,opts)).status,403);
    assert.equal((await handleHomeNews(get(settings),db,opts)).status,403);
  }
  assert.equal((await handleHomeNews(put(input,'https://other.test'),db,editor)).status,403);
  assert.equal((await handleHomeNews(put(input,origin,path),db,editor)).status,405);
  assert.deepEqual(await (await handleHomeNews(get(),db)).json(),{mode:'automatic'});
});
test('bad or oversized inputs leave published news unchanged',async t=>{
  const db=fixture(t);
  await handleHomeNews(put(),db,editor);
  for (const payload of [{mode:'custom',ja:'',en:'OK'},{...input,en:'x'.repeat(181)},
    {...input,en:'x'.repeat(5000)},{...input,ja:'\u0000 bad'},{mode:'bad'}]) {
    assert.equal((await handleHomeNews(put(payload),db,editor)).status,400);
  }
  assert.deepEqual(await (await handleHomeNews(get(),db)).json(),news);
});
test('a missing database does not block the home and does not grant edit permissions',async()=>{
  const bad={prepare(){throw Error('migration pending');}};
  assert.deepEqual(await (await handleHomeNews(get(),bad)).json(),{mode:'automatic'});
  assert.equal((await handleHomeNews(put(),bad,editor)).status,503);
});
