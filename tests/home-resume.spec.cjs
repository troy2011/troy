const {test,expect}=require('@playwright/test');
const code='RSM234';
async function server(page, scenario='playing') {
  const M=await import('../public/js/kingdomTable/match.js');
  const G=await import('../server/game.mjs');
  const match=M.createMatch({players:3}); M.startRound(match);
  const room={code,seats:3,status:'playing',owner:'one',turnAt:Date.now(),match,members:['one','two','three'].map(id=>({id,name:id,rating:1000}))};
  let reads=0, joins=0, state=scenario;
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/me')return route.fulfill({json:state==='guest'?{user:null}: {user:{name:'one',rating:1000,games:1},activeRoom:state==='none'?null:code}});
    if(path.endsWith('/join'))joins++;
    if(path===('/api/rooms/'+code)) {
      reads++;
      if(state==='wrong')return route.fulfill({status:403,json:{error:'membership denied'}});
      return route.fulfill({json:G.viewRoom({...room,status:state,match:state==='waiting'?null:match},'one',0)});
    }
    return route.fulfill({json:{}});
  });
  return {reads:()=>reads,joins:()=>joins,setState:v=>{state=v;}};
}
test('home resumes a verified playing room without the online menu or a join',async({page})=>{
  await page.setViewportSize({width:320,height:740});
  const data=await server(page);
  await page.goto('/tarot-kingdom-table.html');
  const resume=page.getByRole('button',{name:'対戦を再開',exact:true});
  await expect(resume).toBeVisible();
  await expect(page.locator('#ktLobby')).toBeHidden();
  await expect(page.locator('#ktTavernOnline')).toBeHidden();
  await expect(page.locator('#ktTable')).toBeHidden();
  const size=await resume.boundingBox();
  expect(size.x).toBeGreaterThanOrEqual(0); expect(size.x+size.width).toBeLessThanOrEqual(320);
  await resume.click();
  await expect(page.locator('#ktTable')).toBeVisible();
  await expect(page).toHaveURL(new RegExp('room='+code+'$'));
  expect(data.joins()).toBe(0);
  expect(data.reads()).toBeGreaterThanOrEqual(2);
});
for(const state of ['guest','none','waiting','finished','wrong'])test('home hides resume for '+state,async({page})=>{
  const data=await server(page,state);
  await page.goto('/tarot-kingdom-table.html');
  if(!['guest','none'].includes(state))await expect.poll(data.reads).toBe(1);
  await expect(page.locator('#ktHomeResume')).toBeHidden();
  if(state==='waiting') {
    await page.locator('[data-tavern-mode=online]').click();
    await expect(page.locator('#ktResume')).toBeVisible();
  }
});
test('room finished during idle cannot reopen using a stale button',async({page})=>{
  const data=await server(page);
  await page.goto('/tarot-kingdom-table.html');
  await expect(page.locator('#ktHomeResume')).toBeVisible();
  data.setState('finished');
  await page.locator('#ktHomeResume').click();
  await expect(page.locator('#ktHomeResume')).toBeHidden();
  await expect(page.locator('#ktTable')).toBeHidden();
  await expect(page.locator('#ktHomeResumeStatus')).not.toBeEmpty();
});
