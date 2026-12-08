const {test,expect}=require('@playwright/test');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
test.use({launchOptions:{executablePath:process.env.KT_BROWSER_EXECUTABLE,args:['--no-sandbox']}});

const cases=[
  {name:'Strength single',ids:['major-8'],key:'strength'},
  {name:'Strength pair',ids:['major-8','wand-8'],key:'strength'},
  {name:'Ordinary eight',ids:['wand-8']},
  {name:'World',ids:['major-21'],field:'major-10',key:'world'},
  {name:'World reduced motion',ids:['major-21'],field:'major-10',key:'world',reduced:true},
  {name:'Temperance active',label:'クリスニング',stamp:'CHRISTENING',ids:['major-14'],field:'sword-6',lock:'sword',key:'temperance'},
  {name:'Temperance without effect',ids:['major-14'],field:'sword-6'},
  {name:'Justice reverse',ids:['major-11'],field:'sword-6',key:'justice'},
  {name:'Justice restore',ids:['major-11'],field:'sword-14',back:true,key:'justice'},
  {name:'Ordinary eleven',ids:['sword-11'],field:'sword-6'},
  {name:'Double Grog',label:'ダブルグロッグ',stamp:'DOUBLE GROG',ids:['major-5'],key:'skip'},
  {name:'Ordinary skip',ids:['wand-5']},
  {name:'Death at strike',ids:['major-13'],waitForPass:true,key:'death',effect:'.kt-death-reap'},
  {name:'Death without victims',ids:['major-13'],waitForPass:true,withoutVictims:true},
  {name:'Death reduced motion',ids:['major-13'],waitForPass:true,key:'death',reduced:true},
  {name:'Devil exchange',ids:['major-15'],waitForPass:true,choice:'deathSwap',key:'devil',effect:'.kt-devil-resolution'},
  {name:'Devil no exchange or payment',ids:['major-15'],waitForPass:true,choice:'deathSwap',decline:true},
  {name:'Hanged last card',ids:['major-12'],waitForPass:true,choice:'give',key:'hanged',effect:'.kt-hanged-slip'},
  {name:'Hanged decline',ids:['major-12'],waitForPass:true,choice:'give',decline:true},
  {name:'Knight last card',ids:['sword-12'],waitForPass:true,choice:'trash',key:'knight',effect:'.kt-knight-vanish-card'},
  {name:'Strength going out never cuts',ids:['major-8'],finishing:true},
  {name:'Tower counter',ids:['major-16'],field:'sword-15',key:'tower',effect:'.kt-major-landing.is-tower'},
  {name:'Star counter',ids:['major-17'],field:'cup-15',key:'star',effect:'.kt-major-landing.is-star'},
  {name:'Star going out',ids:['major-17'],finishing:true},
  {name:'Moon counter',ids:['major-18'],field:'coin-15',key:'moon',effect:'.kt-major-landing.is-moon'},
  {name:'Sun counter',ids:['major-19'],field:'wand-15',key:'sun',effect:'.kt-major-landing.is-sun'},
  {name:'Sun going out',ids:['major-19'],finishing:true},
];

for (const scenario of cases) test('Arcana sound follows the actual ability: '+scenario.name,async({page})=>{
  const R=await import('../public/js/kingdomTable/rules.js'), M=await import('../public/js/kingdomTable/match.js'), G=await import('../server/game.mjs');
  const all=R.buildDeck(),get=id=>all.find(card=>card.id===id);
  const extra='coin-3';
  const hands=[scenario.finishing?scenario.ids:[...scenario.ids,extra],
    [scenario.withoutVictims?'wand-3':'cup-14','cup-4'],
    [scenario.withoutVictims?'wand-4':'coin-14','sword-2']].map(ids=>ids.map(get));
  const first=scenario.field?get(scenario.field):null;
  const match=M.createMatch({players:3});
  const round=R.createRound({players:3});
  Object.assign(round,{players:hands.map(hand=>({hand,grave:[],exiled:[]})),deck:all.filter(c=>c!==first&&!hands.flat().includes(c)),aside:[],
    field:{kind:first?'normal':null,count:first?1:0,role:null,plays:first?[{by:2,cards:[first],start:true}]:[]},
    back:!!scenario.back, lock:scenario.lock??null, cut:!!scenario.cut,direction:1,passed:[],trashBy:null,judgement:false,han:[0,0,0],
    dealer:0,last:first?2:0,turn:0,drew:false,ceded:0,phase:'play',winner:null,openingWin:null,lastPlay:null,events:[]});
  match.round=round;
  const room={code:'ARC234',owner:'viewer',seats:3,status:'playing',turnAt:Date.now(),match,
    members:[{id:'viewer',name:'Viewer',rating:1000},{id:'one',name:'One',rating:1000},{id:'two',name:'Two',rating:1000}]};
  let revision=0;
  const commit=(seat,action)=>{ expect(G.applyAction(room,seat,action).ok).toBe(true); revision++; };
  await page.setViewportSize({width:390,height:844});
  if(scenario.reduced)await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    window.arcanaAudio=[];
    window.worldAnimation=[];
    window.arcanaGain=[];
    const animate=Element.prototype.animate;
    Element.prototype.animate=function(frames,options){
      const run=animate.call(this,frames,options);
      if(options?.id==='kt-world-hush'){
        window.worldAnimation.push({when:performance.now(),frames,id:options.id,run});
        if(new URL(location.href).searchParams.has('hush-shot'))run.pause();
      }
      return run;
    };
    window.knifeShown=false; window.knifeFoley=0;
    new MutationObserver(records=>{
      for(const record of records) for(const node of record.addedNodes)
        if(node instanceof HTMLElement && (node.matches('[data-kind="cut"]') || node.querySelector('[data-kind="cut"]'))) window.knifeShown=true;
    }).observe(document,{subtree:true,childList:true});
    document.addEventListener('click', e => {
      if(e.target.closest('#ktPlay')) window.arcanaPlayAt = performance.now();
    },true);
    localStorage.setItem('troy:kingdom-table:bgm','off');
  });
  const sample = scenario.ids.includes('major-19') ? 'arcana-sun-v4.ogg' : scenario.ids.includes('major-17') ? 'arcana-star-v3.ogg' : scenario.ids.includes('major-12') ? 'arcana-hanged-v3.ogg' : scenario.key==='world' ? 'arcana-world-impact-v2.ogg' : scenario.key==='temperance' ? 'arcana-temperance-v2.ogg' : scenario.key==='skip' ? 'arcana-skip-v2.ogg' : null;
  if(sample) await page.addInitScript(({prefix,oldSun,oldStar})=>{
    const bytes=new WeakMap(), clips=new WeakMap();
    window.samplePlayback={decoded:[],played:[],last:[],timeline:[]};
    const arr=Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer=async function(){
      const result=await arr.call(this);
      const name=this.url.split('/').at(-1);
      if(name.startsWith(prefix)||(oldSun&&name==='sun-bloom.ogg')||(oldStar&&(name==='star-glint.ogg'||name==='last-card-flash04-v1.ogg')))bytes.set(result,name);
      return result;
    };
    const decode=AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData=async function(data){
      const name=bytes.get(data),clip=await decode.call(this,data);
      if(name){clips.set(clip,name);window.samplePlayback.decoded.push(name);}
      return clip;
    };
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const name=clips.get(this.buffer);
      if(name){
        const last=name==='last-card-flash04-v1.ogg';
        window.samplePlayback[last?'last':'played'].push(name);
        window.samplePlayback.timeline.push({name,at:performance.now()});
      }
      return start.apply(this,args);
    };
  },{prefix:sample.split('-v')[0],oldSun:sample.startsWith('arcana-sun'),oldStar:sample.startsWith('arcana-star')});
  // The browser runs the live UI and real game rules. Spy only on the mixer boundary.
  const source=await readFile(path.join(__dirname,'../public/js/kingdomTable/sfx.js'),'utf8');
  const stub="export function playArcanaResolution(key){window.arcanaAudio.push({key,reaping:!!document.querySelector('.kt-death-reap'),when:performance.now(),activeSweep:document.querySelectorAll('[data-field-sweep]').length});}";
  const spy=source.includes('export function playArcanaResolution')
    ? source.replace(/export function playArcanaResolution\([^)]*\)\s*{/,match=>match+"window.arcanaAudio.push({key:arguments[0],reaping:!!document.querySelector('.kt-death-reap'),when:performance.now(),activeSweep:document.querySelectorAll('[data-field-sweep]').length});")
    : source+"\n"+stub;
  await page.route('**/kingdomTable/sfx.js*',r=>r.fulfill({contentType:'text/javascript',
    body:spy.replace("if(playRecorded('arcana-'+cue,0,1,null,arcanaVolumes[cue]))","window.arcanaGain.push([cue,arcanaVolumes[cue]]);if(playRecorded('arcana-'+cue,0,1,null,arcanaVolumes[cue]))").replace(/export function playRuleProp\([^)]*\)\s*{/,match=>match+"if(arguments[0]==='cut')window.knifeFoley++;").replace(/export function playRuleProp\([^)]*\)\s*{/,
      match=>match+"if(arguments[0]==='cut')window.knifeHeard=true;").replace('export function playMajorOmen(number) {',"export function playMajorOmen(number) { window.arcanaAudio.push({key:'old-'+number});")}));
  await page.route('**/api/**',r=>{
    const u=new URL(r.request().url()).pathname;
    if(u==='/api/me')return r.fulfill({json:{user:{name:'Viewer',rating:1000,games:0},activeRoom:room.code}});
    if(u.endsWith('/action')){
      const {action}=r.request().postDataJSON();
      commit(0,action);
      if(action.type==='deathSwap'){
        commit(1,{type:'deathSwap',id:scenario.decline?null:'cup-4'});
        commit(2,{type:'deathSwap',id:null});
      }
    }
    return r.fulfill({json:G.viewRoom(room,'viewer',revision)});
  });
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/tarot-kingdom-table.html?lang=ja&room='+room.code+(process.env.TROY_WORLD_SHOT&&scenario.name==='World'?'&hush-shot=1':''));
  await expect(page.locator('#ktTable')).toBeVisible();
  if(sample){
    await page.locator('#ktFelt').click({position:{x:16,y:16}});
    await expect.poll(()=>page.evaluate(()=>window.samplePlayback.decoded)).toContain(sample);
  }
  const expected=scenario.key==='world'?['world-impact']:scenario.key?[scenario.key]:[];
  const cues=()=>page.evaluate(()=>window.arcanaAudio.map(({key})=>key));
  for(const id of scenario.ids)await page.locator(`#ktHand [data-card="${id}"]`).click();
  if (scenario.label) await expect(page.locator('#ktMessage')).toContainText(scenario.label);
  await page.locator('#ktPlay').click();
  if (scenario.stamp) await expect(page.locator('.kt-fx-stamp').getByText(scenario.stamp,{exact:true}).or(page.getByText(scenario.stamp,{exact:true})).first()).toBeVisible();
  if(scenario.waitForPass){
    await expect(page.locator('#ktFieldCards .kt-field-top .kt-card')).toHaveCount(1);
    await page.waitForTimeout(360);
    expect(await cues()).toEqual([]);
    commit(1,{type:'pass'});commit(2,{type:'pass'});
  }
  if(scenario.choice){
    await expect(page.locator('#ktChoiceFocus')).toBeVisible();
    expect(await cues()).toEqual([]);
    if(scenario.decline)await page.locator('#ktPass').click();
    else{
      await page.locator(`#ktHand [data-card="${extra}"]`).click();
      await page.locator('#ktPlay').click();
    }
  }
  if(scenario.effect)await expect(page.locator(scenario.effect)).toBeVisible();
  if(scenario.key){
    await expect.poll(cues,{timeout:6500}).toEqual(expected);
    if(scenario.key==='world') {
      const hits=await page.evaluate(()=>window.arcanaAudio);
      const sincePlay = hits[0].when - await page.evaluate(()=>window.arcanaPlayAt);
      expect(sincePlay).toBeGreaterThanOrEqual(scenario.reduced ? 0 : 180);
      expect(sincePlay).toBeLessThan(800);
      expect(hits[0].activeSweep).toBe(0);
      await expect.poll(()=>page.evaluate(()=>window.samplePlayback.played)).toEqual([sample]);
      const whiteBlack=await page.evaluate(()=>window.worldAnimation.map(({when,frames})=>({when,frames})));
      expect(whiteBlack).toHaveLength(1);
      expect(Math.abs(whiteBlack[0].when-hits[0].when)).toBeLessThan(32);
      const radii=whiteBlack[0].frames.map(f=>Number(f.clipPath.match(/^circle\(([^p]+)/)[1]));
      if(scenario.reduced) expect(new Set(radii).size).toBe(1);
      else {expect(radii[0]).toBe(0);expect(radii[1]).toBeGreaterThan(420);}
      if(process.env.TROY_WORLD_SHOT && !scenario.reduced) {
        for(const [index,ms] of [0,250,580].entries()){
          await page.evaluate(t=>{window.worldAnimation[0].run.currentTime=t;},ms);
          await page.screenshot({path:'/tmp/troy-world-hush-frame-'+index+'.png'});
        }
        await page.evaluate(()=>window.worldAnimation[0].run.finish());
      }
    }
    if(scenario.effect==='.kt-death-reap')expect(await page.evaluate(()=>window.arcanaAudio[0].reaping)).toBe(true);
  }
  if(scenario.key==='hanged') expect(await page.evaluate(()=>window.arcanaGain)).toEqual([['hanged',.60]]);
  if(scenario.key==='strength') expect(await page.evaluate(()=>window.arcanaGain)).toEqual([['strength',1.03]]);
  if(scenario.key!=='world') expect(await page.evaluate(()=>window.worldAnimation.length)).toBe(0);
  await page.waitForTimeout(scenario.waitForPass?2100:850);
  if(scenario.key==='world') await expect(page.locator('.kt-world-hush')).toHaveCount(0);
  expect(await cues()).toEqual(expected);
  if(scenario.ids.includes('major-8')){
    expect(await page.evaluate(()=>!!(window.knifeShown || window.knifeHeard))).toBe(false);
    if (!scenario.finishing) {
      expect(round.field.kind).toBeNull();
      expect(round.turn).toBe(0);
    }
  }
  if(sample){
    expect(await page.evaluate(()=>window.samplePlayback.played)).toEqual(scenario.finishing||scenario.decline?[]:[sample]);
  }
  if (scenario.key==='star') {
    const {last,timeline}=await page.evaluate(()=>window.samplePlayback);
    expect(last).toEqual([]);
    expect(timeline.map(x=>x.name)).toEqual(['arcana-star-v3.ogg']);
  }
  if(!scenario.finishing && !scenario.choice && scenario.key==='world'){
    await page.reload();
    await expect(page.locator('#ktTable')).toBeVisible();
    await page.waitForTimeout(650);
    expect(await cues()).toEqual([]);
  }
  expect(errors).toEqual([]);
});
