const {expect,test}=require('@playwright/test');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const table='/tarot-kingdom-table.html';
async function harness(browser,base){
 const {DatabaseSync}=await import('node:sqlite');
 const {handleApi}=await import(pathToFileURL(resolve('server/api.mjs')).href);
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(resolve('drizzle/0000_zippy_whirlwind.sql'),'utf8'));
 sql.exec(readFileSync(resolve('drizzle/0001_avatar_shop.sql'),'utf8'));
 sql.exec(readFileSync(resolve('drizzle/0002_played_roles.sql'),'utf8'));
 sql.exec(readFileSync(resolve('drizzle/0005_ship_shop.sql'),'utf8'));
 sql.exec(readFileSync(resolve('drizzle/0009_flag_loadouts.sql'),'utf8'));
 let batches=Promise.resolve();
 const db={prepare(query){
  return {values:[],bind(...values){this.values=values;return this;},
   first(){return Promise.resolve(sql.prepare(query).get(...this.values)??null)},
   run(){const x=sql.prepare(query).run(...this.values);return Promise.resolve({meta:{changes:Number(x.changes)}})}};
 },batch(stmts){
  const next=batches.then(async()=>{
   sql.exec('BEGIN');
   try{const r=[];for(const stmt of stmts)r.push(await stmt.run());sql.exec('COMMIT');return r;}
   catch(e){sql.exec('ROLLBACK');throw e;}
  });
  batches=next.catch(()=>{});
  return next;
 }};
 const contexts=[],traffic=[];
 async function page(id){
  const context=await browser.newContext({viewport:{width:390,height:844}});contexts.push(context);
  const p=await context.newPage();
  await p.route('**/api/**',async route=>{
    const rq=route.request();
    const headers={...rq.headers(), 'oai-authenticated-user-id':id,'oai-authenticated-user-email':id+'@example.test'};
    headers.origin=base;
    const rsp=await handleApi(new Request(rq.url(),{method:rq.method(),headers,body:rq.postData()||undefined}),db);
    const body=await rsp.text();traffic.push({id,url:new URL(rq.url()).pathname,status:rsp.status,body:JSON.parse(body)});
    await route.fulfill({status:rsp.status,headers:Object.fromEntries(rsp.headers),body});
  });
  return p;
 }
 return {page,traffic,base,close:async()=>{await Promise.all(contexts.map(c=>c.close()));await batches;sql.close();}};
}
async function initialAvatar(page) {
 const dialog=page.locator('#ktAvatarShop');
 await dialog.getByRole('button',{name:'この仲間を選ぶ'}).click();
 await dialog.getByRole('button',{name:'無料で選ぶ'}).click();
 await expect(dialog.getByRole('button',{name:'愚者 使用中'})).toBeVisible();
 await dialog.getByRole('button',{name:'閉じる'}).click();
 await expect(dialog).toBeHidden();
}
async function host(f,seats){
 const h=await f.page('host');
 await h.goto(f.base+table);
 await expect(h.locator('#ktAccount')).toContainText('レート');
 await initialAvatar(h);
 await h.locator('[data-tavern-mode=online]').click();
 if(seats)await h.locator('input[name=ktSeats][value="'+seats+'"]').check();
 await h.locator('#ktCreateRoom').click();
 await expect(h.locator('#ktLobby')).toBeVisible();
 return [h,await h.locator('#ktRoomCode').textContent()];
}
async function guest(f,id,code){
 const g=await f.page(id);
 await g.goto(f.base+table+'?room='+code);
 await initialAvatar(g);
 await expect(g.locator('#ktLobby')).toBeVisible();
 return g;
}
test('three independent browsers start a real three-seat room',async({browser,baseURL})=>{
 const f=await harness(browser,baseURL);
 try{
  const [h,code]=await host(f,3);
  const g=await guest(f,'guest-a',code), k=await guest(f,'guest-b',code);
  for(const p of [h,g,k])await expect(p.locator('#ktRoomCapacity')).toHaveText('3人部屋 · 参加 3/3人');
  await h.locator('#ktRoomStart').click();
  for(const p of [h,g,k])await expect(p.locator('#ktTable')).toBeVisible();
  const started=f.traffic.find(x=>x.url.endsWith('/start'));
  expect(started.status).toBe(200);expect(started.body.members).toHaveLength(3);expect(started.body.members.every(m=>!m.cpu)).toBe(true);
 }finally{await f.close()}
});
test('default four-seat remains waiting with three independent browsers',async({browser,baseURL})=>{
 const f=await harness(browser,baseURL);
 try{
  const [h,code]=await host(f);
  const g=await guest(f,'guest-a',code), k=await guest(f,'guest-b',code);
  await expect(h.locator('#ktRoomMembers .nv-seat-occupied')).toHaveCount(3);
  await expect(h.locator('#ktRoomMembers .nv-seat-vacant')).toHaveCount(1);
  await h.locator('#ktRoomStart').click();
  await expect.poll(()=>f.traffic.find(x=>x.url.endsWith('/start'))?.status).toBe(409);
  expect(f.traffic.find(x=>x.url.endsWith('/start')).body.error).toContain('参加者を待つ');
  for(const p of [h,g,k])await expect(p.locator('#ktTable')).toBeHidden();
  await k.locator('#ktRoomLeave').click();
  for(const p of [h,g])await expect(p.locator('#ktRoomCapacity')).toHaveText('4人部屋 · 参加 2/4人');
  await k.locator('#ktJoinCode').fill(code);
  await k.locator('#ktJoinRoom').click();
  for(const p of [h,g,k])await expect(p.locator('#ktRoomCapacity')).toHaveText('4人部屋 · 参加 3/4人');
  const fourth=await guest(f,'guest-c',code);
  for(const p of [h,g,k,fourth])await expect(p.locator('#ktRoomCapacity')).toHaveText('4人部屋 · 参加 4/4人');
  await h.setViewportSize({width:320,height:740});
  await expect(h.locator('#ktRoomCapacity')).toBeVisible();
  expect(await h.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await h.locator('#ktRoomStart').click();
  for(const p of [h,g,k,fourth])await expect(p.locator('#ktTable')).toBeVisible();
 }finally{await f.close()}
});
