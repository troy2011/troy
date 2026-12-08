const {test,expect} = require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
const preview='/tarot-kingdom-table.html?kraken-preview=1&seed=42#practice';
const title='#ktKrakenTitle';
const reveal='#ktTable.is-kraken-revealing';
const portraits='.kt-seat[data-kraken-arm]:visible > .kt-seat-portrait:not(.kt-seat-grip)';
async function enter(page,width,seats,options={}) {
  await page.setViewportSize({width,height:844});
  await page.route('**/api/**', route=>route.fulfill({json:{user:null}}));
  await page.goto(options.fast ? preview.replace('#','&fast=1#') : preview);
  if(seats===3) await page.locator('input[name="ktSeats"][value="3"]').check();
  await page.locator('#ktKrakenStart').click();
}
for(const [width,seats] of [[320,3],[390,4],[1100,4]]) test(`${width}px, ${seats} seats start empty, then darkness, arrival, relighting and return of control`,async ({page})=>{
  const errors=[];page.on('pageerror', e=>errors.push(e.message));
  await enter(page,width,seats);
  await expect(page.locator(reveal)).toHaveCount(1);
  expect(await page.locator('#ktActions').evaluate(el=>el.inert)).toBe(true);
  expect(await page.locator('#ktHand').evaluate(el=>el.inert)).toBe(true);
  await expect(page.locator('#ktHand')).toBeHidden();
  await expect(page.locator('#ktFieldCards')).toBeHidden();
  await expect(page.locator('#ktFieldOwner')).toBeHidden();
  await expect(page.locator('.kt-kraken-deal-card')).toHaveCount(0);
  const animationState = await page.locator(reveal).evaluate((table)=>{
    const arms=table.querySelectorAll('.kt-seat[data-kraken-arm]:not([hidden]) > .kt-seat-portrait:not(.kt-seat-grip)');
    const states = {};
    for(const arm of arms){
      const side=arm.parentElement.dataset.krakenArm;
      const isMain=side==='main';
      const anim=arm.getAnimations().find(animation=>animation.animationName===(isMain?'kt-kraken-arm-descend':'kt-kraken-arm-slide'));
      const distance=()=>{
        const box=arm.getBoundingClientRect();
        return isMain ? -box.bottom : side==='left' ? -box.right : box.left;
      };
      anim.pause();
      const delay = anim.effect.getTiming().delay;
      anim.currentTime=100;
      const begin={opacity:Number(getComputedStyle(arm).opacity),distance:distance()};
      anim.currentTime=delay+310;
      const mid={opacity:Number(getComputedStyle(arm).opacity),distance:distance()};
      anim.currentTime=2650;
      const end={opacity:Number(getComputedStyle(arm).opacity),distance:distance()};
      states[side]={begin,mid,end,delay};
    }
    return states;
  });
  expect(Object.keys(animationState).sort()).toEqual(seats===3?['left','right']:['left','main','right']);
  expect(animationState.left.delay).toBeLessThan(animationState.right.delay);
  if(seats===4) expect(animationState.right.delay).toBeLessThan(animationState.main.delay);
  for(const {begin,mid,end} of Object.values(animationState)){
    expect(begin.opacity).toBe(0); expect(mid.opacity).toBe(1); expect(end.opacity).toBe(1);
    expect(begin.distance).toBeGreaterThan(mid.distance);
    expect(mid.distance).toBeGreaterThan(end.distance);
  }
  const lighting=await page.locator('#ktKrakenDarkness').evaluate(shade=>{
    const anim=shade.getAnimations().find(a=>a.animationName==='kt-kraken-entry-darkness');
    anim.pause();
    return [0,1800,2530,2715,2855,2980,3075,3158].map(ms=>{
      anim.currentTime=ms;
      return +getComputedStyle(shade).opacity;
    });
  });
  expect(lighting.slice(0,2).every(value=>value>=.64)).toBe(true);
  expect(lighting[2]).toBeGreaterThan(.5);
  expect(lighting[4]).toBeGreaterThan(.1);
  expect(lighting.every((value,i)=>i===0||value<=lighting[i-1])).toBe(true);
  expect(lighting.at(-1)).toBeLessThan(.02);
  await expect(page.locator(reveal)).toHaveCount(0);
  const flights = page.locator('.kt-kraken-deal-card');
  await expect(flights.first()).toBeVisible();
  await expect(page.locator('#ktFieldOwner')).toBeHidden();
  await expect(page.locator(title)).toBeVisible();
  await expect(page.locator(portraits)).toHaveCount(seats-1);
  await expect(flights).toHaveCount(0);
  await expect(page.locator('#ktFieldOwner')).toBeVisible();
  const laidOut=await page.locator(portraits).evaluateAll((arms)=>arms.map(a=>{
    const host=a.parentElement;
    const [ox,oy]=getComputedStyle(a).transformOrigin.split(' ').map(parseFloat);
    const fan=host.querySelector('.kt-opponent-hand');
    const grip=host.querySelector('.kt-seat-grip');
    const matrix=new DOMMatrix(getComputedStyle(a).transform);
    const edge=host.closest('.kt-app').getBoundingClientRect();
    const side=host.dataset.krakenArm;
    // Innermost opaque point near the lower cut edge of each original arm.
    const root=matrix.transformPoint(new DOMPoint(a.clientWidth*(side==='left'?.38:.465)-ox,a.clientHeight*.96-oy));
    const seat=host.getBoundingClientRect();
    const cutX=seat.left+a.offsetLeft+ox+root.x;
    const cutY=seat.top+a.offsetTop+oy+root.y;
    return {
      side, angle:Math.abs(Math.atan2(matrix.b,matrix.a)*180/Math.PI),
      rootOutside:side==='main'?cutY<edge.top:side==='left'?cutX<edge.left:cutX>edge.right,
      anchorError: Math.hypot(fan.offsetLeft-a.offsetLeft-ox,fan.offsetTop-a.offsetTop-oy),
      maskInSync:getComputedStyle(grip).transform===getComputedStyle(a).transform,
    };
  }));
  for(const p of laidOut){
    expect(p.angle).toBeCloseTo(p.side==='main'?180:48,2);
    expect(p.rootOutside).toBe(true);
    expect(p.anchorError).toBeLessThan(3);
    expect(p.maskInSync).toBe(true);
  }
  await expect.poll(()=>page.locator('#ktActions').evaluate(el=>el.inert)).toBe(false);
  await expect.poll(()=>page.locator('#ktHand').evaluate(el=>el.inert)).toBe(false);
  expect(errors).toEqual([]);
});
test('reduced motion presents Kraken and controls immediately',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await enter(page,390,4);
  await expect(page.locator(reveal)).toHaveCount(0);
  await expect(page.locator(title)).toBeVisible();
  await expect(page.locator('#ktKrakenDarkness')).toHaveCSS('opacity','0');
  expect(await page.locator('#ktActions').evaluate(el=>el.inert)).toBe(false);
});
test('switching on reduced motion mid-entrance restores play immediately',async({page})=>{
  await enter(page,390,4);
  await expect(page.locator(reveal)).toHaveCount(1);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator(reveal)).toHaveCount(0);
  expect(await page.locator('#ktActions').evaluate(el=>el.inert)).toBe(false);
});

// The full PNG boxes are mostly transparent and intentionally intersect. Compare the
// painted silhouettes in board coordinates, not those boxes, as well as the card pose.
for(const width of [320,390,470,1100]) test(`main arm holds upright cards clear of the right hook at ${width}px`,async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await enter(page,width,4);
  await expect(page.locator('.kt-seat[data-kraken-arm="main"] .kt-opponent-hand')).toBeVisible();
  const result=await page.evaluate(async()=>{
    const host=arm=>document.querySelector('.kt-seat[data-kraken-arm="'+arm+'"]');
    const portrait=arm=>host(arm).querySelector('.kt-seat-portrait:not(.kt-seat-grip)');
    const main=host('main'),fan=main.querySelector('.kt-opponent-hand'),grip=main.querySelector('.kt-seat-grip');
    await Promise.all(['main','right'].map(s=>portrait(s).decode()));
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const table=main.closest('.kt-app').getBoundingClientRect();
    const mask=side=>{
      const img=portrait(side), style=getComputedStyle(img), mat=new DOMMatrix(style.transform);
      const origin=style.transformOrigin.split(' ').map(parseFloat), seat=host(side).getBoundingClientRect();
      const cvs=document.createElement('canvas');cvs.width=Math.ceil(table.width);cvs.height=Math.ceil(Math.max(main.getBoundingClientRect().bottom,host('right').getBoundingClientRect().bottom)-table.top);
      const ctx=cvs.getContext('2d');
      ctx.translate(seat.left-table.left+img.offsetLeft+origin[0],seat.top-table.top+img.offsetTop+origin[1]);
      ctx.transform(mat.a,mat.b,mat.c,mat.d,0,0);
      ctx.drawImage(img,-origin[0],-origin[1],img.offsetWidth,img.offsetHeight);
      return ctx.getImageData(0,0,cvs.width,cvs.height);
    };
    const a=mask('main'),b=mask('right');let minHorizontalGap=Infinity,commonRows=0;
    for(let y=0;y<a.height;y++){let last=-1,first=a.width;for(let x=0;x<a.width;x++){
      const i=(y*a.width+x)*4+3;if(a.data[i]>110)last=x;if(b.data[i]>110&&x<first)first=x;
    }if(last>=0&&first<a.width){minHorizontalGap=Math.min(minHorizontalGap,first-last);commonRows++;}}
    const fanMatrix=new DOMMatrix(getComputedStyle(fan).transform), seat=main.getBoundingClientRect();
    const anchorY=seat.top+fan.offsetTop;
    return {angle:Math.atan2(fanMatrix.b,fanMatrix.a)*180/Math.PI, gap:minHorizontalGap, commonRows,
      cardAboveGrip:[...fan.children].every(c=>c.getBoundingClientRect().top<anchorY-10),
      foreground:Number(getComputedStyle(grip).zIndex)>Number(getComputedStyle(fan).zIndex)};
  });
  expect(result.angle).toBeCloseTo(0,3);
  expect(result.cardAboveGrip).toBe(true);
  expect(result.foreground).toBe(true);
  expect(result.commonRows).toBeGreaterThan(8);
  expect(result.gap).toBeGreaterThanOrEqual(4);
});

test('Crimson online table shows three red arms after a three-seat request and keeps them on reload',async ({page})=>{
  const {startGame,viewRoom}=await import('../server/game.mjs');
  const room={code:'234560',status:'waiting',owner:'pilot',seats:3,kraken:true,krakenRated:true,crimsonKraken:true,
    members:[{id:'pilot',name:'Pilot',rating:1500}]};
  startGame(room);
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/api/**',route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname==='/api/me')return route.fulfill({json:{user:{name:'Pilot',rating:1500,games:3},activeRoom:room.code}});
    return route.fulfill({json:viewRoom(room,'pilot',1)});
  });
  await page.goto('/tarot-kingdom-table.html?room='+room.code);
  await expect(page.locator(title)).toHaveText('伝説戦：紅クラーケン');
  await expect(page.locator('#ktFelt')).toHaveAttribute('data-seats','4');
  await expect(page.locator(portraits)).toHaveCount(3);
  expect(await page.locator(portraits).evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).filter.includes('sepia')))).toBe(true);
  await page.reload();
  await expect(page.locator(title)).toHaveText('伝説戦：紅クラーケン');
  await expect(page.locator(portraits)).toHaveCount(3);
});
