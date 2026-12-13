const {test,expect}=require('@playwright/test');

for(const rank of [1,2]) for(const lang of ['ja','en']) test('Christmas portraits and awarded gift are readable on a narrow phone: '+lang+' rank '+rank,async({page})=>{
  const G=await import('../server/game.mjs');
  const room={code:'527194',owner:'viewer',seats:3,christmasEvent:true,ratedCpuEntry:true,status:'waiting',
    members:[{id:'viewer',name:'Viewer',rating:1250}]};
  G.startGame(room);
  room.match.round.events=[];
  let ended=false;
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1250},activeRoom:room.code}});
    return route.fulfill({json:G.viewRoom(room,'viewer',ended?2:1)});
  });
  const url='/tarot-kingdom-table.html?room='+room.code+'&lang='+lang;
  await page.goto(url);
  await expect(page.locator('#ktKrakenTitle')).toHaveText(lang==='ja'?'クリスマス特別卓':'Christmas Special Table');
  for (const [id,name] of [['#ktSeatRight',lang==='ja'?'海賊サンタ':'Pirate Santa'],['#ktSeatTop',lang==='ja'?'赤鼻':'Red Nose'],['#ktSeatLeft',lang==='ja'?'青鼻':'Blue Nose']]) {
    const seat=page.locator(id);
    const label=seat.locator('.kt-seat-name');
    if (name==='Pirate Santa') {
      await expect(label).toHaveText('Santa');
      await expect(label).toHaveAttribute('title',name);
    } else await expect(label).toHaveText(name);
    await expect.poll(()=>seat.locator('.kt-seat-portrait:not(.kt-seat-grip)').evaluate(i=>i.naturalWidth)).toBe(640);
    const file = { '#ktSeatRight':'santa', '#ktSeatTop':'red-nose', '#ktSeatLeft':'blue-nose' }[id];
    await expect(seat.locator('.kt-seat-portrait:not(.kt-seat-grip)')).toHaveAttribute('src', new RegExp('/' + file + '-table-v' + (file === 'blue-nose' ? '4' : '3') + '\\.webp$'));
    await expect(seat.locator('.kt-fan-card')).toHaveCount(8);
    await expect.poll(()=>seat.locator('.kt-seat-grip').evaluate(i=>i.style.clipPath.startsWith('polygon('))).toBe(true);
  }
  ended=true;
  Object.assign(room.match.round,{phase:'over',winner:0,events:[]});
  Object.assign(room.match,{over:true,played:4,chips:[1400,rank===1?980:1500,900,800],lastResult:{winner:0,winnerHan:1,delta:[0,0,0,0],payments:[],hanPool:null}});
  Object.assign(room,{status:'finished',christmasBonus:rank===1?100:50,coinRewards:[rank===1?114:64,null,null,null],results:[{previous:1250,rating:1266,change:16},null,null,null]});
  await page.goto(url);
  await expect(page.locator('.kt-holiday-reward')).toContainText(rank===1?'100':'50',{timeout:10000});
  await expect(page.locator('.kt-avatar-earned')).toContainText(rank===1?'114':'64');
  await expect(page.locator('.kt-holiday-gift')).toBeVisible();
  expect(await page.locator('body').evaluate(n=>n.scrollWidth)).toBeLessThanOrEqual(320);
});

for(const [lang,wins,ownsShip] of [['ja',0,false],['en',1,true]]) test('Christmas prizes in the flag shop and shipyard: '+lang,async({page})=>{
  await page.setViewportSize({width:320,height:640});
  const ship='pirate-santa-ship',flag='pirate-santa-flag';
  let equipped=null;
  await page.route('**/api/**',route=>{
    const p=new URL(route.request().url()).pathname;
    if(p==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1250,christmasWins:wins}}});
    if(p==='/api/flag-loadout')return route.fulfill({json:{flagId:null}});
    if(p==='/api/flag-role-records')return route.fulfill({json:{cpu:{},online:{},unclassified:0}});
    if(p==='/api/ship-shop'){
      if(route.request().method()==='POST')equipped=route.request().postDataJSON().shipId;
      return route.fulfill({json:{gold:5000,catalog:[],ownedShipIds:ownsShip?['nameless',ship]:['nameless'],equippedShipId:equipped??'nameless'}});
    }
    return route.fulfill({json:{}});
  });
  await page.goto('/tarot-kingdom-table.html?lang='+lang);
  await page.locator('#ktShopOpen').click();
  await page.locator('[data-shop-destination=ktFlagRoom]').click();
  const flagTile=page.locator('[data-flag-id="'+flag+'"]');
  if(wins===0){
    await expect(page.locator('#ktFlagRoom [data-flag-summary]')).toContainText('解放済み');
    await expect(flagTile).toHaveCount(0);
    await expect(page.locator('#ktFlagRoom')).not.toContainText('サンタの海賊旗');
  }else{
    await expect(flagTile).toHaveCount(1);
    await flagTile.click();
    const flagDetail=page.locator('#ktFlagItem');
    await expect(flagDetail).toContainText('first outright at the Christmas table');
    await expect(flagDetail.locator('[data-online-flag]')).toHaveCount(1);
    expect(await flagDetail.locator('img').evaluate(i=>i.decode().then(()=>i.naturalWidth))).toBe(640);
    await flagDetail.locator('form button').click();
  }
  await page.locator('#ktFlagRoom [data-shop-back]').click();
  await page.locator('[data-shop-destination=ktShipyardRoom]').click();
  const shipTile=page.locator('[data-shop-item="'+ship+'"]');
  await expect(shipTile).toContainText(ownsShip?'Owned':'イベント限定');
  await shipTile.click();
  const shipDetail=page.locator('#ktShopItemBody');
  await expect(shipDetail).toContainText(lang==='ja'?'単独1位を10回':'10 outright wins');
  expect(await shipDetail.locator('img').evaluate(i=>i.decode().then(()=>i.naturalWidth))).toBe(720);
  await expect(shipDetail.getByRole('button')).toHaveCount(ownsShip?1:0);
  if(ownsShip){
    await shipDetail.getByRole('button',{name:'Equip'}).click();
    await expect(shipDetail).toContainText('Equipped');
    expect(equipped).toBe(ship);
  }
});

test('Santa entrance plays one three-bell cue in the dark, reveals the crew, then deals',async({page})=>{
  const G=await import('../server/game.mjs');
  const room={code:'633904',owner:'viewer',seats:3,christmasEvent:true,ratedCpuEntry:true,status:'waiting',
    members:[{id:'viewer',name:'Viewer',rating:1090}]};
  G.startGame(room);
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const urls=new WeakSet(),clips=new WeakSet();
    window.santaCues=[];
    const buffer=Response.prototype.arrayBuffer,decode=AudioContext.prototype.decodeAudioData;
    const start=AudioBufferSourceNode.prototype.start;
    Response.prototype.arrayBuffer=async function(){
      const bytes=await buffer.call(this);
      if(this.url.endsWith('sleigh-three-v1.ogg'))urls.add(bytes);
      return bytes;
    };
    AudioContext.prototype.decodeAudioData=async function(bytes){
      const clip=await decode.call(this,bytes);
      if(urls.has(bytes))clips.add(clip);
      return clip;
    };
    AudioBufferSourceNode.prototype.start=function(...args){
      if(clips.has(this.buffer))window.santaCues.push({duration:this.buffer.duration,entrance:!!document.querySelector('.is-santa-revealing')});
      return start.apply(this,args);
    };
  });
  await page.route('**/api/**',route=>{
    const p=new URL(route.request().url()).pathname;
    if(p==='/api/me')return route.fulfill({json:{user:{name:'Viewer',rating:1090},activeRoom:room.code}});
    return route.fulfill({json:G.viewRoom(room,'viewer',1)});
  });
  await page.goto('/tarot-kingdom-table.html?lang=ja');
  const resume=page.locator('#ktHomeResume');
  await expect(resume).toBeVisible();
  await resume.click();
  const table=page.locator('#ktTable'), reveal=page.locator('#ktTable.is-santa-revealing');
  await expect(reveal).toBeVisible();
  await expect(page.locator('#ktHand')).toBeHidden();
  await expect(page.locator('#ktFieldCards')).toBeHidden();
  await expect.poll(()=>page.locator('#ktSantaDarkness').evaluate(n=>Number(getComputedStyle(n).opacity))).toBeGreaterThan(.60);
  await expect.poll(()=>page.evaluate(()=>window.santaCues.length)).toBe(1);
  const [cue]=await page.evaluate(()=>window.santaCues);
  expect(cue.entrance).toBe(true);
  expect(cue.duration).toBeCloseTo(1.77,1);
  await expect(table).toHaveClass(/is-kraken-dealing/);
  await expect(reveal).toHaveCount(0);
  await expect(table).not.toHaveClass(/is-kraken-dealing/);
  await expect(page.locator('#ktHand')).toBeVisible();
  expect(await page.evaluate(()=>window.santaCues.length)).toBe(1);
  await page.goto('/tarot-kingdom-table.html?room='+room.code+'&lang=ja');
  await expect(page.locator('#ktKrakenTitle')).toBeVisible();
  await expect(reveal).toHaveCount(0);
});
