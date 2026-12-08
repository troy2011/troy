import {christmasShipId} from './christmasPrizes.js?v=1-santa-secret-flag-v1-santa-painted-art-v1';
import {barrageFlashesMs} from './shipCannonPlan.js?v=3-christmas-prizes-v1';
import {doubloonSalvo} from './clearSalvo.js?v=2';
import {shipFlagLayout} from './shipFlagLayout.js?v=1-christmas-prizes-v1';
import {layoutRangerFlush} from './rangerFlushLayout.js?v=2';
import {shipMuzzle} from './shipMuzzles.js?v=7-christmas-prizes-v1';
import {shipPeakScale} from './shipScale.js?v=5-christmas-prizes-v1';
import {activeTableLanguage} from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';

// Roles determine titles and salvos; the fitted hull is chosen independently.
const roles={
    2:['water-flush','フラッシュ','Flush'],
    1:['straight','ストレート','Straight'],
    3:['full-house','フルハウス','Full House'],
    4:['four-card','フォーカード','Four of a Kind'],
    elemental:['elemental','エレメンタル','Elemental'],
    5:['world','ザ・ワールド','The World'],
    6:['straight-flush','ストレートフラッシュ','Straight Flush'],
    7:['five-card','ファイブカード','Five of a Kind'],
    8:['royal-straight-flush','ロイヤルストレートフラッシュ','Royal Straight Flush'],
    9:['high-elemental','ハイエレメンタル','High Elemental'],
};
export const STARTER_SHIP_ID='nameless';
const fleet=[
 [STARTER_SHIP_ID,'nameless','名もなき船','The Nameless',0],
 ['ranger','ranger-weathered','レンジャー','Ranger',500],
 ['mary-celeste','mary-celeste-new','メアリー・セレスト','Mary Celeste',500],
 ['cutty-sark','wind-flush','カティ・サーク','Cutty Sark',800],
 ['golden-hind','world','ゴールデン・ハインド','Golden Hind',1800],
 ['queen-anne','straight-flush','クイーン・アンズ・リベンジ','Queen Anne’s Revenge',3800],
 ['dutchman','royal-straight-flush-call','フライング・ダッチマン','Flying Dutchman',5000],
 ['swallow','straight-call','スワロー','Swallow',650],
 ['palatine','fire-flush','パラタイン','Palatine',650],
 ['bounty','bounty-canvas','バウンティ','Bounty',800],
 ['fancy','full-house','ファンシー','Fancy',1050],
 ['caleuche','full-house-call','カレウチェ','Caleuche',1300],
 ['constitution','constitution-canvas','コンスティテューション','Constitution',1800],
 ['whydah','four-card-call','ウィダー','Whydah',1800],
 ['beagle','elemental','ビーグル','Beagle',1800],
 ['octavius','elemental-call','オクタヴィウス','Octavius',2600],
 ['victoria','victoria-offset-sails','ビクトリア','Victoria',2600],
 ['satisfaction','five-card','サティスファクション','Satisfaction',3200],
 ['deering','five-card-call','キャロル・A・ディアリング','Carroll A. Deering',3200],
 ['naglfar','straight-flush-call','ナグルファル','Naglfar',4300],
 ['royal-fortune','royal-straight-flush','ロイヤル・フォーチュン','Royal Fortune',5000],
 ['oseberg','oseberg-fresh-v2','オーセベリ船','Oseberg Ship',1300],
 ['adventure-galley','adventure-galley-fresh-v2','アドベンチャー・ギャレー','Adventure Galley',2600],
 ['galera-real','galera-real-fresh-v2','ガレーラ・レアル','Galera Real',3800],
 ['vasa','vasa-fresh-v2','ヴァーサ','Vasa',4300],
 [christmasShipId,'pirate-santa-2026-v3','サンタの海賊船','Santa’s Galleon',null],
];
export const shipStock = ()=>fleet.map(([id,art,ja,en,price])=>({id,ja,en,price,...(id===christmasShipId?{eventPrize:true}:{}),image:new URL(art+'-ship.webp',assetRoot).href}));
export function syncEquippedShip(data){
    const own=new Set([STARTER_SHIP_ID,...data.ownedShipIds.filter(id=>fleet.some(ship=>ship[0]===id))]);
    accountState={own,id:own.has(data.equippedShipId)?data.equippedShipId:STARTER_SHIP_ID,
        coins:data.gold,prices:new Map(data.catalog.map(item=>[item.id,item.price])),available:true};
    preloadShip(accountState.id);
}
const previewShop=()=>new URLSearchParams(globalThis.location?.search).get('shipShopPreview')==='1';
const shopKey='tarot-kingdom:ship-shop-demo:v2';
let shopState, accountShop;
const defaultAccount={own:new Set([STARTER_SHIP_ID]),id:STARTER_SHIP_ID,coins:0,prices:new Map(),available:false};
let accountState=defaultAccount;
export function primeEquippedShip(id) {
    if(!fleet.some(ship=>ship[0]===id))return;
    accountState={...accountState,id};
    preloadShip(id);
}

export const currentShipId = () => previewShop() ? shopProgress().id : accountState.id;

export function preloadShip(id){
    const ship=fleet.find(x=>x[0]===id);
    if(ship)imageFor(ship[1]+'-ship');
}
function shopProgress(){
    if(shopState)return shopState;
    let saved;
    try{saved=JSON.parse(localStorage.getItem(shopKey));}catch{}
    const own=new Set([STARTER_SHIP_ID,...(saved?.id==='ranger'?['ranger']:[]),...(Array.isArray(saved?.own)?saved.own.filter(id=>fleet.some(ship=>ship[0]===id)):[])]);
    return shopState={own,id:own.has(saved?.id)?saved.id:STARTER_SHIP_ID,coins:Number.isInteger(saved?.coins)&&saved.coins>=0&&saved.coins<=25000?saved.coins:25000};
}
function saveShipShop(){ try{localStorage.setItem(shopKey,JSON.stringify({...shopState,own:[...shopState.own]}));}catch{} }
export function initShipShop(adapter){
    const preview=previewShop();
    if(!preview&&!adapter)return;
    accountShop=preview?null:adapter;
    const button=document.getElementById('ktShipShopOpen'), dialog=document.getElementById('ktShipShop');
    if(!button||!dialog)return;
    const grid=dialog.querySelector('[data-grid]'), close=dialog.querySelector('[data-close]'), status=dialog.querySelector('[role=status]');
    const L=(ja,en)=>activeTableLanguage()==='ja'?ja:en;
    let pending=null,busy=false,problem='';
    const accept=syncEquippedShip;
    const state=()=>preview?shopProgress():accountState;
    const render=()=>{
        const current=state();
        dialog.querySelector('h2').textContent=L('船ショップ','Ship Shop');
        button.textContent=button.closest('.kt-shop-destination')?L('船を見る','Browse ships'):L('船ショップ','Ship Shop');
        close.textContent=L('閉じる','Close');
        dialog.querySelector('[data-note]').textContent=preview?L('試作版・テストコイン：','Preview · Test coins: ')+current.coins.toLocaleString():
            busy?L('読み込み中…','Loading…'):problem||L('アバターポイント：','Avatar points: ')+current.coins.toLocaleString();
        grid.replaceChildren();
        for(const [id,art,ja,en,demoPrice] of fleet){
            if(id===christmasShipId && !current.own.has(id))continue;
            const price=preview?demoPrice:current.prices.get(id);
            const tile=document.createElement('article');tile.dataset.shipId=id;
            const image=imageFor(art+'-ship').cloneNode();image.alt='';
            const name=document.createElement('strong');name.textContent=L(ja,en);
            const action=document.createElement('button');action.className='kt-button';action.type='button';
            const equipped=current.id===id, owned=current.own.has(id);
            action.disabled=busy||equipped||(!preview&&!current.available)||(!owned&&(!Number.isInteger(price)||current.coins<price));
            action.textContent=equipped?L('装備中','Equipped'):owned?L('装備する','Equip'):
                pending===id?L('購入を確定','Confirm purchase'):Number.isInteger(price)?preview?L(price+'枚で購入','Buy for '+price):L(price.toLocaleString()+'ポイントで購入','Buy for '+price.toLocaleString()+' points'):L('未購入','Not owned');
            const focus=()=> (grid.querySelector('[data-ship-id="'+id+'"] button:not(:disabled)')||close).focus();
            action.onclick=async()=>{
                if(busy||action.disabled)return;
                const mode=owned?'equip':'buy';
                if(!owned&&pending!==id){pending=id;status.textContent=L(price.toLocaleString()+'ポイントを使います。','Spend '+price+' points?');render();focus();return;}
                pending=null;
                if(preview){
                    if(owned)current.id=id;
                    else {current.coins-=price;current.own.add(id);}
                    saveShipShop();
                }else{
                    busy=true;render();
                    try{accept(await accountShop.change({action:mode,shipId:id,expectedPrice:price}));
                        if(mode==='buy')globalThis.dispatchEvent(new Event('kt-cosmetic-wallet-updated'));}
                    catch(err){status.textContent=err.message;busy=false;render();focus();return;}
                    busy=false;
                }
                status.textContent=owned?L(ja+'を装備しました。','Equipped '+en+'.'):L(ja+'を入手しました。','Acquired '+en+'.');
                render();focus();
            };
            tile.append(image,name,action);grid.append(tile);
        }
    };
    async function load(){
        if(preview||busy)return;
        problem='';busy=true;
        if(dialog.open)render();
        try{accept(await accountShop.read());}
        catch(err){accountState=defaultAccount;problem=err.message;}
        finally{busy=false;if(dialog.open)render();}
    }
    if(!button.hasAttribute('aria-hidden'))button.hidden=false;
    button.onclick=()=>{pending=null;status.textContent='';render();dialog.showModal();close.focus();void load();};
    render();void load();
}
const assetRoot=new URL('../../assets/tarot-kingdom-table/role-ship-v1/',import.meta.url);
export const SHIP_TITLE_MS=105;
const BASE_VOYAGE_MS=1750;
const EXTRA_VOYAGE_MS={6:800,7:800,8:1500};
export function shipVoyageMs(rank){return BASE_VOYAGE_MS+(EXTRA_VOYAGE_MS[rank]??0);}
export function shipRole(rank,high){return roles[rank===4&&['elemental','quad'].includes(high)?'elemental':rank]??null;}

// Each part is [time, blast weight, color]. Patterns describe the hand,
// not the ship. Leave the title's own entrance silent.
const elemental=[[480,'small','fire'],[625,'small','water'],[925,'small','wind'],[1070,'small','earth']];
const shotPatterns={
    fullHouse:[[595,'small','amber'],[1020,'large','amber']],
    four:[[470,'small','amber'],[620,'small','amber'],[925,'small','amber'],[1075,'small','amber']],
    world:[[1000,'grand','gold']],
    five:[[500,'medium','amber'],[700,'medium','amber'],[1120,'medium','amber'],[1370,'medium','amber'],[1620,'medium','amber']],
    straightFlush:[[455,'small','ice'],[610,'small','ice'],[765,'small','ice'],[1250,'medium','ice'],[1590,'large','ice']],
    royal:[[480,'medium','gold'],[695,'medium','gold'],[1120,'large','gold'],[1780,'grand','gold']],
    elemental,
    highElemental:[...elemental,[1220,'large','violet']],
};
const BANDS={3:'fullHouse',4:'four',5:'world',6:'straightFlush',7:'five',8:'royal',9:'highElemental'};
const light={
 amber:['#ffbd72','#c45d23'],gold:['#ffda7b','#d98932'],
 fire:['#ff9879','#c74d33'],water:['#81d8f2','#3276b5'],
 wind:['#fae892','#b89837'],earth:['#a2d89a','#47805c'],
 ice:['#b5defc','#6598c5'],violet:['#dec5ff','#7e63ae'],
};
const scalePx={small:25,medium:32,large:44,grand:52};
export function shipSalvo(rank,high){
    const name=rank===4&&(high==='quad'||high==='elemental')?'elemental':BANDS[rank];
    return shotPatterns[name]??[];
}

// The closing flash is confined to the ocean band: the table and cards never flash.
const finaleByRank={
    4:['amber',.34,255],5:['gold',.57,470],6:['ice',.43,310],
    7:['amber',.46,375],8:['gold',.72,620],
};
export function shipFinale(rank,high,index){
    if(index!==shipSalvo(rank,high).length-1||rank===4&&['quad','elemental'].includes(high))return null;
    return finaleByRank[rank]??null;
}
function lightOcean(layer,config,instant=false){
    const [tint,power,duration]=config;
    const [warm,rim]=light[tint];
    const glow=document.createElement('i');
    glow.className='kt-role-ship-finale';glow.setAttribute('aria-hidden','true');
    Object.assign(glow.style,{position:'absolute',inset:'0',pointerEvents:'none',
        background:`radial-gradient(ellipse at 50% 72%, ${warm} 0%, ${rim} 34%, transparent 74%)`});
    layer.append(glow);
    glow.animate([
        {opacity:instant ? power*.8 : 0,transform:'scaleX(.52)'},
        {opacity:power,transform:'scaleX(.86)',offset:.13},
        {opacity:0,transform:'scaleX(1.18)'},
    ],{duration,easing:'ease-out',fill:'both'}).finished.then(()=>glow.remove(),()=>glow.remove());
}

function flare(motion,placement,index,weight,tint,[hullX,hullY],smokeMs=400){
    const forward=placement.id==='galera-real';
    const extent=scalePx[weight]/Math.max(.33,motion.getBoundingClientRect().width/placement.width);
    const [warm,rim]=light[tint];
    // The bitmap is contained horizontally and aligned to the bottom inside the moving layer.
    const x=(placement.width-placement.w)/2+placement.w*hullX;
    const y=placement.height-placement.h+placement.h*hullY;
    const blast=document.createElement('i');
    blast.className='kt-ship-cannon'; blast.setAttribute('aria-hidden','true');
    blast.dataset.shot=String(index); blast.dataset.weight=weight; blast.dataset.tint=tint;
    if(forward)blast.dataset.direction='bow';
    Object.assign(blast.style,{left:x+'px',top:y+'px',width:extent+'px',height:(extent*.62)+'px',
        position:'absolute',pointerEvents:'none',borderRadius:'50%',background:`radial-gradient(ellipse, #fff3d8 0 9%, ${warm} 23%, ${rim} 47%, transparent 72%)`});
    motion.append(blast);
    blast.animate([
        {opacity:.92,transform:'translate(-50%,-50%) scale(.65)'},
        {opacity:.7,transform:forward?'translate(-26%,-54%) scale(1.22)':'translate(-46%,-54%) scale(1.22)',offset:.23},
        {opacity:0,transform:forward?'translate(18%,-67%) scale(1.5)':'translate(-32%,-76%) scale(1.5)'},
    ],{duration:155,easing:'ease-out',fill:'both'}).finished.then(()=>blast.remove(),()=>blast.remove());
    if(smokeMs<=0)return;
    const smoke=document.createElement('i');
    smoke.className='kt-ship-smoke';smoke.setAttribute('aria-hidden','true');
    Object.assign(smoke.style,{left:x+'px',top:y+'px',width:(extent*1.20)+'px',height:(extent*.84)+'px',position:'absolute',pointerEvents:'none',
        background:'radial-gradient(ellipse, rgba(205,192,159,.72) 1%, rgba(160,148,128,.45) 36%, transparent 72%)'});
    motion.insertBefore(smoke,blast);
    smoke.animate([
        {opacity:0,transform:'translate(-50%,-50%) scale(.7)'},
        {opacity:.63,transform:forward?'translate(-33%,-61%) scale(1.18)':'translate(-60%,-64%) scale(1.18)',offset:.23},
        {opacity:0,transform:forward?'translate(24%,-97%) scale(2.14)':'translate(-115%,-125%) scale(2.14)'},
    ],{duration:smokeMs,easing:'ease-out',fill:'both'}).finished.then(()=>smoke.remove(),()=>smoke.remove());
}

const images=new Map();
const imageFor=(file)=>{
    if(!images.has(file)){
        const image=new Image();
        image.src=new URL(file+'.webp'+(file.endsWith('-title')?'?v=title-metrics-v1':''),assetRoot);
        images.set(file,image);
    }
    return images.get(file);
};
export function preloadRoleShips(){
    imageFor(fleet[0][1]+'-ship');
    if(previewShop())imageFor(fleet.find(ship=>ship[0]===shopProgress().id)[1]+'-ship');
}


// Different silhouettes of motion, without moving the actual table or the cards.
const titleMotion={
    straight:['glide',24,0,.99,370],
    'water-flush':['rise',0,12,1,390],
    'full-house':['settle',0,-14,1.04,270],
    'four-card':['lock',-18,0,.96,210],
    elemental:['unfold',0,0,.84,335],
    'high-elemental':['unfold',0,0,.76,355],
    world:['emerge',0,11,.81,440],
    'straight-flush':['slice',-30,3,.97,240],
    'five-card':['drive',0,-22,.88,300],
    'royal-straight-flush':['royal',0,16,.76,340],
};
function fitRoleTitleLine(title,frameWidth){
    if(!title.isConnected)return;
    const available=frameWidth*.94-4; // reserve the edge stroke and recoil margin
    title.style.fontSize=title.dataset.preferredSize ? title.dataset.preferredSize+'px' : '';
    const natural=title.getBoundingClientRect().width;
    const base=parseFloat(getComputedStyle(title).fontSize);
    if(natural>available && base>0)title.style.fontSize=Math.floor(base*available/natural*10)/10+'px';
}

function animateRoleTitle(title,key,voyageMs,avoidFlag=false){
    const [kind,x,y,scale,ms]=titleMotion[key];
    title.dataset.motion=kind;
    const mask=kind==='unfold'?'inset(0 46% 0 46%)':kind==='slice'?'inset(0 72% 0 0)':'inset(0)';
    title.animate([
        {opacity:0,translate:x+'px '+(avoidFlag?0:y)+'px',scale,clipPath:mask,easing:'cubic-bezier(.16,.88,.30,1)'},
        {opacity:1,translate:'0px 0px',scale:1,clipPath:'inset(0%)'},
    ],{duration:ms,fill:'both'});
    title.animate([{opacity:1},{opacity:0}],{
        delay:voyageMs-SHIP_TITLE_MS-175,duration:175,fill:'forwards',
    });
}
const defaultVoyage=[[0,-54,.30],[.19,-18,1],[.76,10,1],[1,69,0]];
const voyageByRank={
    4:[[0,-46,.32],[.15,-29,1],[.84,47,1],[1,65,0]],
    5:[[0,-54,.30],[.36,-3,1],[.63,1,1],[.78,16,1],[1,69,0]],
    7:[[0,-50,.38],[.15,-32,1],[.84,51,1],[1,70,0]],
    8:[[0,-54,.32],[.16,-23,1],[.38,-2,1],[.58,2,1],[.81,21,1],[1,65,0]],
};
const smooth=x=>x*x*(3-2*x);
function sampleVoyage(path,offset){
    const end=path.findIndex(([time])=>time>=offset);
    const [t0,x0,o0]=path[Math.max(0,end-1)], [t1,x1,o1]=path[end];
    const f=t1===t0?0:(offset-t0)/(t1-t0);
    return [x0+(x1-x0)*f,o0+(o1-o0)*f];
}

export function roleShipKeyframes(rank,high,height,peak){
    const ordinaryFour=rank===4&&!['elemental','quad'].includes(high);
    const path=rank===4&&!ordinaryFour?defaultVoyage:voyageByRank[rank]??defaultVoyage;
    const windAt=.42, crestAt=.57;
    const voyageMs=shipVoyageMs(rank);
    const nearest=rank===8?.38:.82/(voyageMs/1000);
    const fixed=rank===1||rank===2;
    const offsets=[...new Set([windAt,crestAt,.10,.19,.20,.24,.28,.37,nearest,.56,.66,.76,.86,.94,
        ...path.map(([t])=>t),...Array.from({length:33},(_,i)=>i/32)])].sort((a,b)=>a-b);
    const heave=Math.min(4.8,height*.034);
    const swell=rank===1?.48:rank===3?.33:ordinaryFour?.28:rank===5?.16:rank===6?.22:rank===7?.26:rank===8?.28:1;
    return offsets.map(offset=>{
        let [x,opacity]=sampleVoyage(path,offset);
        const gust=Math.max(0,(offset-windAt)/(1-windAt));
        const windLift=rank===1?Math.sin(Math.PI*Math.min(1,gust/.59))**2:0;
        let crest=0;
        if(rank===1){
            x=-30+13*Math.min(1,offset/windAt)+93*gust**1.85;
            opacity=Math.min(1,.34+offset/.19,Math.max(0,(1-offset)/.11));
        }else if(rank===6){
            // The bow climbs before the hull crests; forward acceleration starts beyond the crest.
            const from=.22,to=.78;
            crest=offset<crestAt?smooth(Math.max(0,(offset-from)/(crestAt-from))):1-smooth(Math.min(1,(offset-crestAt)/(to-crestAt)));
            x=offset<.24?-54+35*offset/.24:offset<crestAt?-19+13*(offset-.24)/(crestAt-.24):-6+80*((offset-crestAt)/(1-crestAt))**1.47;
        }
        const closeness=smooth(Math.min(1,offset/nearest));
        const scale=fixed?peak:peak*((rank===8?.76:.83)+(rank===8?.24:.17)*closeness);
        const phase=offset*voyageMs/1450*2*Math.PI;
        const envelope=smooth(Math.min(1,offset/.15))*smooth(Math.min(1,(1-offset)/.17));
        const settle=rank===3?5*envelope:0; // Leave space below the stern for the large gun's drop.
        const rise=-heave*envelope*Math.sin(phase-.40)*swell-1.6*windLift-Math.min(13,height*.062)*crest-settle;
        const pitch=-1.32*envelope*Math.sin(phase+.16)*swell-1.05*windLift-3.1*crest;
        return {offset,transform:`translate(${x.toFixed(3)}%, ${rise.toFixed(2)}px) rotate(${pitch.toFixed(3)}deg) scale(${scale.toFixed(4)})`,opacity};
    });
}

export function roleShipRecoil(rank,high,weight,index){
    let power={small:1.1,medium:2.1,large:3.4,grand:5}[weight];
    let x=(index%2===0?1:-1)*power;
    let y=weight==='grand'?-4:weight==='large'?-2.5:0;
    let duration={small:115,medium:135,large:185,grand:245}[weight];
    let recover=.38;
    if(rank===3){
        [x,y,duration,recover]=weight==='large'?[-4.4,8,340,.52]:[-2.1,2.6,125,.38];
    }else if(rank===4&&!['elemental','quad'].includes(high)){
        [x,y,duration]=[-4.1,.7,112];
    }else if(rank===5){
        [x,y,duration]=[-2.8,2,260];
    }else if(rank===7){
        [x,y,duration]=[-1.25,.5,112];
    }else if(rank===8){
        [x,y,duration]=weight==='grand'?[-3.1,3.8,290]:[-1.6,1.2,150];
    }
    const frames=[
        {translate:'0px 0px',offset:0},
        {translate:`${x}px ${y}px`,offset:.15},
        {translate:`${-x*.43}px ${rank===3&&weight==='large'?y*.52:-y*.42}px`,offset:recover},
        {translate:`${x*.14}px 0px`,offset:.78},
        {translate:'0px 0px',offset:1},
    ];
    return {frames,duration};
}

// Finish on the overlay's actual removal, including when a newer play retires it.
const shipEndings=new WeakMap();
export function retireRoleShip() {
    for(const old of document.querySelectorAll('.kt-fx .kt-role-ship')) {
        const finish=shipEndings.get(old);
        if(finish)finish();else old.remove();
    }
}

// Keep water visible beneath the keel, even during recoil. Size limits for the
// mast, title and cannon anchors use this same smaller motion frame.
export function roleShipHullClearance(height){
    return Math.min(24,Math.max(14,Math.round(height*.10)));
}

// The cannon's voyage comes forward with the boss, but the keel stays
// above both the cards and the deck line, even on compact screens.
export function raidShipLaneOffset(round,{height,bottom,seaBottom}){
    const wanted=[-8,-4,0,6,12][round-1]??0;
    if(wanted<=0)return wanted;
    const keelMargin=roleShipHullClearance(height);
    const waterRoom=seaBottom-(bottom-keelMargin)-8;
    return Math.max(0,Math.min(wanted,keelMargin-7,waterRoom));
}

export function showRoleShip({rank,high,mine=false,shipId,flag,table,cards,fx,sound,onEnd,doubloons,showPayout=true,raidRound=null}){
    if(shipId===null)return false; // CPU seats keep their normal hand presentation.
    const role=shipRole(rank,high);
    if(!role||!fx.moving()||document.hidden)return false;
    const layer=document.querySelector('.kt-fx');
    const felt=table?.getBoundingClientRect();
    if(!layer||!felt)return false;
    const [titleKey,,en]=role;
    const paid=doubloonSalvo(doubloons);
    const motionRank=paid?.motionRank??rank;
    const motionHigh=paid?undefined:high;
    const voyageMs=shipVoyageMs(motionRank);
    const selected=shipId??(mine?(previewShop()?shopProgress().id:accountState.id):STARTER_SHIP_ID);
    let [id,key]=fleet.find(ship=>ship[0]===selected)||fleet[0];
    let shipSource=imageFor(key+'-ship');
    if(!shipSource.complete||!shipSource.naturalWidth){
        [id,key]=fleet[0];shipSource=imageFor(key+'-ship');
        if(!shipSource.complete||!shipSource.naturalWidth)return false;
    }
    // The upper seats may be covered during the cut-in, but the five cards stay unobscured.
    const top=Math.max(16,felt.top-48);
    const bottom=Math.min(cards.top-8,innerHeight-8);
    const height=Math.min(238,bottom-top);
    const width=Math.min(felt.width-12,innerWidth-16,420);
    if(height<58||width<125)return false;
    const left=Math.min(innerWidth-width-8,Math.max(8,felt.left+(felt.width-width)/2));
    retireRoleShip();
    const root=document.createElement('div');
    const finish=()=>{
        if(!shipEndings.delete(root))return;
        root.remove();onEnd?.();
    };
    shipEndings.set(root,finish);
    root.className='kt-role-ship';
    root.dataset.role=titleKey;
    root.dataset.ship=id;
    if(paid)root.dataset.doubloons=String(doubloons);
    Object.assign(root.style,{top:(bottom-height)+'px',height:height+'px'});
    const shade=document.createElement('div');
    shade.className='kt-role-ship-shade';
    root.append(shade);
    const stage=document.createElement('div');
    stage.className='kt-role-ship-stage';
    Object.assign(stage.style,{left:left+'px',width:width+'px'});
    root.append(stage);
    const ship=shipSource.cloneNode();
    ship.className='kt-role-ship-art'; ship.alt='';
    const keelMargin=roleShipHullClearance(height);
    const motionHeight=height-keelMargin;
    const motion=document.createElement('div');
    motion.className='kt-role-ship-motion';
    if(raidRound){
        const sea=table.closest('.kt-app')?.querySelector('.kt-raid-scene')?.getBoundingClientRect();
        if(sea?.height){
            const drop=raidShipLaneOffset(raidRound,{height,bottom,seaBottom:sea.top+sea.height*.54});
            motion.style.translate='0 '+drop+'px';
        }
    }
    Object.assign(motion.style,{position:'absolute',inset:`0 0 ${keelMargin}px`,transformOrigin:'50% 100%'});
    motion.append(ship);
    stage.append(motion);
    const title=document.createElement('span');
    title.lang='en';
    title.className='kt-role-ship-title';
    title.textContent=paid&&showPayout?`+${doubloons}Đ`:en.toUpperCase();
    if(title.textContent.length>=13)title.classList.add('is-long');
    stage.append(title);
    layer.append(root);
    const ratio=shipSource.naturalWidth/shipSource.naturalHeight;
    const renderedWidth=Math.min(width,motionHeight*ratio);
    const renderedHeight=renderedWidth/ratio;
    const originalPeak=shipPeakScale(id,{width,height,renderedWidth,renderedHeight});
    const rangerFlush=!paid && id==='ranger' && titleKey==='water-flush';
    const layout=rangerFlush?layoutRangerFlush({width,height:motionHeight,renderedWidth,renderedHeight,peak:originalPeak}):null;
    const fixed=motionRank===1||motionRank===2;
    const mast=flag&&shipFlagLayout(id,{width,height:motionHeight,renderedWidth,renderedHeight,peak:originalPeak,fixed,ranger:layout});
    if(mast){
        const cloth=document.createElement('img');
        cloth.className='kt-role-ship-flag';cloth.src=flag.image;cloth.alt='';cloth.draggable=false;
        // All approved cloth exports share the same margin and right-edge hoist.
        Object.assign(cloth.style,{position:'absolute',left:(mast.hoistX-mast.localWidth*(628/608))+'px',
            top:(mast.hoistY-mast.localHeight*(300/280)+2/mast.scale)+'px',
            width:(mast.localWidth*640/608)+'px',height:(mast.localHeight*320/280)+'px',pointerEvents:'none'});
        motion.append(cloth);
    }
    if(layout){
        title.style.top=layout.top+'px';
        title.dataset.preferredSize=layout.fontSize;
    }
    const fit=()=>{
        fitRoleTitleLine(title,width);
        if(!mast||layout||!title.isConnected)return;
        const box=title.getBoundingClientRect();
        const y=box.y-root.getBoundingClientRect().y;
        if(y+box.height+6<=mast.flagTop||y>=mast.flagBottom+6)return;
        const below=Math.ceil(mast.flagBottom+8);
        title.style.top=Math.min(height-box.height-3,below)+'px';
    };
    fit();
    document.fonts?.load('700 32px "KT Almendra"').then(fit,()=>{});
    shade.animate([
        {opacity:0,offset:0},{opacity:1,offset:.115},
        {opacity:1,offset:.77},{opacity:0,offset:1},
    ],{duration:voyageMs,easing:'linear',fill:'both'});
    // Keep the wake anchored. Only stronger hands grow, then hold their size through exit.
    const peak=mast?.scale??layout?.peak??originalPeak;
    motion.animate(roleShipKeyframes(motionRank,motionHigh,height,peak),{duration:voyageMs,easing:'linear',fill:'both'});
    sound?.();
    const shots=paid?.shots??shipSalvo(rank,high);
    const placement={id,width,height:motionHeight,w:renderedWidth,h:renderedHeight};
    shots.forEach(([at,weight,tint,burstMs],index)=>fx.later(at,()=>{
        if(!root.isConnected||!fx.moving()||document.hidden)return;
        const muzzle=shipMuzzle(id,index);
        // Do not paint a fictitious cannon port on unarmed hulls.
        if(!muzzle&&!paid)return;
        const finale=paid ? (burstMs?['gold',.72,Math.max(620,burstMs)]:null) : shipFinale(rank,high,index);
        if(muzzle)flare(motion,placement,index,weight,tint,muzzle,finale&&motionRank===8?880:400);
        if(finale)lightOcean(shade,finale,Boolean(burstMs));
        else if(paid&&!muzzle)lightOcean(shade,[tint,.46,180],true);
        const {frames,duration}=roleShipRecoil(motionRank,motionHigh,weight,index);
        motion.animate(frames,{duration,easing:'linear'});
        const soundFinale=!paid&&finale?(rank===7||rank===8?'chain':rank===5?'impact':null):null;
        const shot={index,weight,shipId:id,burstMs,finale:soundFinale,remainingMs:voyageMs-at};
        sound?.(shot);
        // Further accents share the recording's timing and hull-dependent playback rate.
        // Keep these lights local to the gun (or a low sea glint on an unarmed hull).
        barrageFlashesMs(shot).slice(1).forEach((delay,pulse)=>fx.later(delay,()=>{
            if(!root.isConnected||!fx.moving()||document.hidden)return;
            const port=shipMuzzle(id,index+pulse+1);
            if(port)flare(motion,placement,index+pulse+1,'small',tint,port,0);
            else lightOcean(shade,[tint,.20,110],true);
        }));
    }));
    fx.later(SHIP_TITLE_MS,()=>{
        if(!root.isConnected||!fx.moving()||document.hidden){finish();return;}
        title.classList.add('is-visible');
        animateRoleTitle(title,paid?'full-house':titleKey,voyageMs,rangerFlush||!!mast);
    });
    fx.later(voyageMs,finish);
    return true;
}
