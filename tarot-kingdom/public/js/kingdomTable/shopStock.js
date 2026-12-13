import {raidShipSkills} from './raidShipSkills.js';
import {crewLore,shipLore} from './shopLore.js?v=1-nameless-v1-fleet-v1-crew-dialogue-v1';
import {backStock} from './cardBacks.js?v=1';
import {activeTableLanguage,translateTable} from './tableLocale.js?v=english-audit-v1';
import {avatars} from './avatarArt.js?v=whole-hand-grips-v2';
import {shipStock,syncEquippedShip,STARTER_SHIP_ID} from './roleShip.js?v=role-ship-v14-human-crew-almendra-top-title-v1-hull-range-v4-muzzles-v1-nameless-v1-canvas-v5-fleet-fresh-v2-ranger-weathered-v1-one-line-title-v1-ranger-flush-gap-v2-mast-flag-v1-ocean-fullwidth-v1-role-voyages-v2-hull-clearance-v1-ship-pass-gate-v1-fleet-foley-v1-final-dock-v1-christening-grog-v1-pirate-code-v1-clear-salvo-v1-mighty-clear-v1-role-names-v1-bundle-v160-play-v1-christmas-prizes-v1-santa-painted-art-v1-raid-lane-v1-english-audit-v1';
const L=(ja,en)=>activeTableLanguage()==='ja'?ja:en;
const coins=n=>new Intl.NumberFormat(activeTableLanguage()==='ja'?'ja-JP':'en-US').format(n);
const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
};
function art(src,cls){
    const img=el('img',cls);img.src=src;img.alt='';img.decoding='async';
    return img;
}
const stocks={
    ktCardBackRoom:{kind:'cardBack',endpoint:'/api/card-back-shop',list:()=>backStock},
    ktCrewRoom:{kind:'avatar', endpoint:'/api/avatar-shop', list:()=>avatars.map(a=>({id:a.id,ja:a.name,en:translateTable(a.name,'en'),image:a.icon,detail:a.portrait}))},
    ktShipyardRoom:{kind:'ship', endpoint:'/api/ship-shop',list:shipStock},
};

export function installShopStock(){
    const overlay=document.getElementById('ktShopItem'), body=document.getElementById('ktShopItemBody');
    const feedback=document.getElementById('ktShopItemStatus'), close=document.getElementById('ktShopItemClose');
    if(!overlay||!body||!close)return ()=>{};
    const runs=new Map();
    let active=null;
    function info(run,item){
        const {data}=run, kind=run.config.kind;
        const owned=(kind==='ship'?data?.ownedShipIds:kind==='cardBack'?data?.ownedCardBackIds:data?.ownedAvatarIds)?.includes(item.id)??(kind==='ship'&&item.id===STARTER_SHIP_ID||kind==='cardBack'&&item.id==='skull');
        const equipped=(kind==='ship'?data?.equippedShipId:kind==='cardBack'?data?.equippedCardBackId:data?.equippedAvatarId)===item.id;
        const starter=!!data&&kind==='avatar'&&!data.starterClaimed&&item.id<=6;
        const price=starter?0:(data?.catalog.find(x=>x.id===item.id)?.price??item.price);
        const name=L(item.ja,item.en);
        const tag=equipped?L('装備中','Equipped'):owned?L('入手済み','Owned'):
            item.eventPrize?L('イベント限定','Event exclusive'):price===0?L('無料','Free'):Number.isSafeInteger(price)?coins(price):'';
        return {owned,equipped,starter,price,name,tag};
    }
    async function request(run,payload){
        const options={credentials:'same-origin',cache:'no-store'};
        if(payload)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
        const res=await fetch(run.config.endpoint,options);
        if(res.status===401)return null;
        const data=await res.json().catch(()=>null);
        if(!res.ok)throw new Error(L(data?.error||'ショップに接続できませんでした。','Could not update the shop. Please try again.'));
        const owned=run.config.kind==='ship'?data?.ownedShipIds:run.config.kind==='cardBack'?data?.ownedCardBackIds:data?.ownedAvatarIds;
        if(!Number.isSafeInteger(data?.gold)||data.gold<0||!Array.isArray(data.catalog)||!Array.isArray(owned))
            throw new Error(L('ショップ情報を読み込めませんでした。','Could not load shop data.'));
        return data;
    }
    function accept(run,data){
        run.data=data;run.signedOut=!data;
        if(data&&run.config.kind==='ship')syncEquippedShip(data);
    }
    function draw(run){
        const oldScroll=run.wrapper.scrollTop;
        const balance=run.loading?L('読み込み中…','Loading…'):run.problem||
            (run.data?L('アバターポイント：','Avatar points: ')+coins(run.data.gold):(document.documentElement.dataset.ktGuestMode ? L('ショップを読み込めませんでした。ブラウザの保存設定を確認してください。','Could not load the shop. Check your browser storage settings.') : L('購入・装備にはログインが必要です','Sign in to buy or equip')));
        if(run.summary.textContent!==balance)run.summary.textContent=balance;
        if(run.firepower){
            const multiplier=run.problem?null:run.data?.firepowerMultiplier;
            const valid=Number.isSafeInteger(multiplier)&&multiplier>=100;
            const label=valid?L('現在の砲撃力','Current firepower')+' ×'+(multiplier/100).toFixed(2):'';
            if(run.firepower.textContent!==label)run.firepower.textContent=label;
            run.firepower.hidden=!valid;
        }
        const grid=el('div','kt-stock-grid'+(run.config.kind==='cardBack'?'':' kt-stock-grid-five'));
        const items=run.config.kind==='ship'?[...run.items].sort((a,b)=>{
            if(a.id===STARTER_SHIP_ID||b.id===STARTER_SHIP_ID)return a.id===STARTER_SHIP_ID?-1:1;
            return (info(run,a).price??Infinity)-(info(run,b).price??Infinity);
        }):run.items;
        for(const item of items){
            const x=info(run,item);
            const tile=el('button','kt-stock-card');tile.type='button';tile.dataset.shopItem=String(item.id);
            tile.toggleAttribute('data-equipped',x.equipped);
            tile.setAttribute('aria-haspopup','dialog');tile.setAttribute('aria-controls','ktShopItem');
            const image=art(item.image,'kt-stock-thumb');image.loading='lazy';
            tile.append(image,el('strong','',x.name));
            if(x.tag)tile.append(el('small','',x.tag));
            tile.onclick=()=>{active={run,item,confirm:false,busy:false};feedback.textContent='';drawDetail();overlay.showModal();overlay.scrollTop=0;close.focus({preventScroll:true});};
            grid.append(tile);
        }
        run.wrapper.replaceChildren(grid);
        run.wrapper.scrollTop=oldScroll;
    }
    function drawDetail(){
        if(!active)return;
        const task=active,{run,item,confirm,busy}=task;
        const x=info(run,item),kind=run.config.kind;
        close.setAttribute('aria-label',L('詳細を閉じる','Close details'));
        const title=el('h2','',x.name);title.id='ktShopItemTitle';
        const artwork=art(item.detail??item.image,'kt-stock-detail-art');
        if(kind==='ship'){
            const stage=el('div','kt-stock-ship-stage');
            title.className='kt-stock-ship-name';
            const reading=el('small','kt-stock-ship-reading',item.ja);
            reading.lang='ja';
            const english=el('span','kt-stock-ship-english',item.en.toUpperCase());
            english.lang='en';
            if(item.en.length>14)english.classList.add('is-long');
            title.replaceChildren(...(activeTableLanguage()==='en'?[english]:[reading,english]));
            stage.append(artwork,title);
            body.replaceChildren(stage);
        }else body.replaceChildren(artwork,title);
        if(x.tag)body.append(el('p','kt-stock-item-price',Number.isSafeInteger(x.price)&&x.tag===coins(x.price)?x.tag+L(' ポイント',' points'):x.tag));
        const lore=kind==='ship'?shipLore[item.id]:kind==='avatar'?crewLore[item.id]:null;
        if(lore)body.append(el('p','kt-stock-item-lore',L(...lore)));
        if(kind==='ship' && raidShipSkills[item.id]){
            body.append(el('p','kt-stock-item-lore',L('レイド得意技　','Raid skill — ')+L(...raidShipSkills[item.id])));
        }
        if(item.eventPrize){
            body.append(el('p','kt-stock-item-lore',L(
                'サンタ卓で単独1位を10回取ると解放される限定船。',
                'Unlocks after 10 outright wins at the Christmas table.')));
            if(!x.owned)return;
        }
        if(!run.data){
            if(run.signedOut && !document.documentElement.dataset.ktGuestMode){
                const login=el('a','kt-button',L('ログイン','Sign in'));
                login.href='/signin-with-chatgpt?return_to=%2Ftarot-kingdom-table.html';login.target='_top';body.append(login);
            }
            return;
        }
        if(x.equipped)return;
        const action=x.starter?'starter':x.owned?'equip':'buy';
        const priceMissing=action==='buy'&&(!Number.isSafeInteger(x.price)||x.price>run.data.gold);
        const cta=el('button','kt-button',busy?L('更新中…','Updating…'):confirm?L('確定する','Confirm'):
            action==='starter'?L('この仲間を選ぶ','Choose companion'):action==='equip'?L('装備する','Equip'):kind==='cardBack'?L(coins(x.price)+'ポイントで交換','Redeem for '+coins(x.price)+' points'):L('購入','Buy'));
        cta.type='button';cta.disabled=busy||priceMissing;
        if(priceMissing&&Number.isSafeInteger(x.price))body.append(el('p','',L('あと','Need ')+coins(x.price-run.data.gold)+L('ポイント必要',' more points')));
        cta.onclick=async()=>{
            if(task.busy||cta.disabled)return;
            if(action!=='equip'&&!task.confirm){task.confirm=true;feedback.textContent=action==='buy'?L('購入するとポイントを使います。','This spends your points.'):L('最初の仲間は一人だけ選べます。','You can choose one starter.');drawDetail();body.querySelector('button')?.focus();return;}
            task.busy=true;drawDetail();
            try{
                const payload={action,[kind+'Id']:item.id};
                if(action==='buy')payload.expectedPrice=x.price;
                const data=await request(run,payload);
                accept(run,data);draw(run);
                if(data)globalThis.dispatchEvent(new Event('kt-cosmetic-wallet-updated'));
                if(active===task)feedback.textContent=data?(action==='equip'?L('装備しました。','Equipped.'):L('入手しました。','Acquired.')):L('ショップを開き直してお試しください。','Reopen the shop and try again.');
            }catch(err){if(active===task)feedback.textContent=translateTable(err.message);}
            finally{task.busy=false;task.confirm=false;if(active===task){drawDetail();close.focus({preventScroll:true});}}
        };
        body.append(cta);
    }
    overlay.addEventListener('close',()=>{
        if(!active)return;
        const {run,item}=active;active=null;
        if(run.room.open)run.wrapper.querySelector('[data-shop-item="'+item.id+'"]')?.focus({preventScroll:true});
    });
    return async room=>{
        const config=stocks[room.id],wrapper=room.querySelector('[data-shop-stock]'),summary=room.querySelector('[data-shop-balance]');
        if(!config||!wrapper||!summary)return;
        let run=runs.get(room);
        if(!run){run={room,config,wrapper,summary,firepower:room.querySelector('[data-ship-firepower]'),items:config.list(),data:null,loading:false,signedOut:false,problem:''};runs.set(room,run);}
        run.loading=true;run.problem='';draw(run);
        try{
            accept(run,await request(run));
        }
        catch(err){run.problem=translateTable(err.message);}
        finally{run.loading=false;draw(run);if(active?.run===run)drawDetail();}
    };
}
