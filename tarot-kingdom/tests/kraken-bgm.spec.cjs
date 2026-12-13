const {test,expect} = require('@playwright/test');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});
test('boss music begins after the reveal and stays independent from storm effects',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/**',r=>r.fulfill({json:{user:null}}));
  await page.addInitScript(()=>{
    const ids=new WeakMap(), tracks=new WeakMap(), gains=new WeakMap();
    window.bossAudio={starts:[],stops:[],stormLevels:[]};
    const arrayBuffer=Response.prototype.arrayBuffer,decode=AudioContext.prototype.decodeAudioData;
    const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
    const connect=AudioBufferSourceNode.prototype.connect,ramp=AudioParam.prototype.linearRampToValueAtTime;
    Response.prototype.arrayBuffer=async function(){
      const bytes=await arrayBuffer.call(this);
      const id=this.url.match(/bgm-v1\/([a-z]+)\.mp3$/)?.[1] || (this.url.endsWith('rain-wind-thunder-v2.ogg')?'storm':'');
      if(id)ids.set(bytes,id);
      return bytes;
    };
    AudioContext.prototype.decodeAudioData=async function(bytes){
      const id=ids.get(bytes),b=await decode.call(this,bytes);if(id)tracks.set(b,id);return b;
    };
    AudioBufferSourceNode.prototype.connect=function(node,...args){
      if(tracks.get(this.buffer)==='storm'&&node.gain)gains.set(node.gain,true);
      return connect.call(this,node,...args);
    };
    AudioParam.prototype.linearRampToValueAtTime=function(gain,time){
      if(gains.has(this))window.bossAudio.stormLevels.push(gain);
      return ramp.call(this,gain,time);
    };
    AudioBufferSourceNode.prototype.start=function(...args){
      const id=tracks.get(this.buffer);
      if(id)window.bossAudio.starts.push({id,offset:args[1]??0,loop:this.loop,start:this.loopStart,end:this.loopEnd,revealing:!!document.querySelector('.is-kraken-revealing')});
      return start.apply(this,args);
    };
    AudioBufferSourceNode.prototype.stop=function(...args){
      const id=tracks.get(this.buffer); if(id)window.bossAudio.stops.push(id);
      return stop.apply(this,args);
    };
  });
  await page.goto('/tarot-kingdom-table.html?kraken-preview=1&seed=42#practice');
  await page.locator('#ktKrakenStart').click();
  await expect(page.locator('.is-kraken-revealing')).toHaveCount(1);
  await expect.poll(()=>page.evaluate(()=>window.bossAudio.starts.some(e=>e.id==='kraken'))).toBe(true);
  const state=await page.evaluate(()=>window.bossAudio);
  expect(state.starts.find(e=>e.id==='kraken')).toMatchObject({loop:true,start:0,offset:.455,revealing:false});
  expect(state.starts.find(e=>e.id==='kraken').end).toBeCloseTo(172.8,1);
  expect(state.starts.filter(e=>e.id==='storm')).toHaveLength(1);
  expect(state.starts.some(e=>e.id==='match')).toBe(false);
  expect(state.stormLevels).toEqual(expect.arrayContaining([.22,.095]));
  await page.locator('#ktSettings').click();
  await page.locator('#nvMusicSetting').uncheck();
  await expect.poll(()=>page.evaluate(()=>window.bossAudio.stops.filter(id=>id==='kraken').length)).toBe(1);
  expect(await page.evaluate(()=>window.bossAudio.stops.includes('storm'))).toBe(false);
  expect(await page.evaluate(()=>window.bossAudio.stormLevels.at(-1))).toBe(.32);
  await page.locator('#nvMusicSetting').check();
  await expect.poll(()=>page.evaluate(()=>window.bossAudio.starts.filter(e=>e.id==='kraken').length)).toBe(2);
  const [cue,resumed]=await page.evaluate(()=>window.bossAudio.starts.filter(e=>e.id==='kraken'));
  expect(resumed.offset).toBeGreaterThan(cue.offset);
  await page.locator('#nvSoundSetting').uncheck();
  await expect.poll(()=>page.evaluate(()=>window.bossAudio.stops.filter(id=>id==='storm').length)).toBe(1);
  expect(await page.evaluate(()=>window.bossAudio.stops.filter(id=>id==='kraken').length)).toBe(1);
  await page.locator('#ktExitCpu').click();
  await page.getByRole('button',{name:'終了して戻る',exact:true}).click();
  await expect(page.locator('#ktTable')).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>window.bossAudio.stops.filter(id=>id==='kraken').length)).toBe(2);
  await page.locator('#ktStart').click();
  await expect.poll(()=>page.evaluate(()=>window.bossAudio.starts.filter(e=>e.id==='match').length)).toBe(1);
  expect(await page.evaluate(()=>window.bossAudio.starts.filter(e=>e.id==='kraken').length)).toBe(2);
  expect(errors).toEqual([]);
});
