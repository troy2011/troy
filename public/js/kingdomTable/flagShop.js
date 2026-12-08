import {activeTableLanguage} from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import {readPracticeRecords} from './roleRecords.js?v=173-death-1';
import {practiceFlag,savePracticeFlag,findFlag} from './flagPresentation.js?v=4-christening-grog-v1-kraken-v1-pirate-code-v1-secret-flags-v1-davy-locker-v1-weigh-anchor-v1-pirate-flags-v2-against-tide-v1-crimson-reward-v1-secret-crimson-v1-christmas-prizes-v1-santa-secret-flag-v1-santa-painted-art-v1';
import {roleFlags,secretRoleFlags,accountBossFlags,accountFlagCountKey,flagProgress} from './roleFlags.js?v=3-christening-grog-v1-kraken-v1-pirate-code-v1-secret-flags-v1-davy-locker-v1-weigh-anchor-v1-pirate-flags-v2-against-tide-v1-crimson-reward-v1-secret-crimson-v1-christmas-prizes-v1-santa-secret-flag-v1-santa-painted-art-v1';
import {troyFlag} from './privateFlags.js?v=1';
const L=(ja,en)=>activeTableLanguage()==='ja'?ja:en;
const label=f=>L(f.ja,f.en);
const make=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;
    return node;
};
const integerMap=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.values(value).every(n=>Number.isSafeInteger(n)&&n>=0);
export function installFlagShop(room,overlay){
    const grid=room.querySelector('[data-flag-grid]'), summary=room.querySelector('[data-flag-summary]'), note=room.querySelector('[data-flag-note]');
    const detail=overlay.querySelector('[data-flag-detail]'),close=overlay.querySelector('button');
    let match=null,local={},phase='loading',current=null,controller=null,onlineFlag=null,loadoutKnown=false,hasPrivateFlag=false,bossCounts={};
    const isBoss=f=>!!accountFlagCountKey(f);
    const progress=f=>flagProgress(f,local,isBoss(f)?bossCounts:match);
    const bossCondition=f=>f.conditionJa?L(f.conditionJa,f.conditionEn):L('レートCPU戦でクラーケンを1回討伐','Defeat the Kraken once in rated CPU battles');
    const secretCondition=f=>L(f.conditionJa,f.conditionEn)+(f.goal>1?L(' 累計'+f.goal+'回。',' Achieve this '+f.goal+' times.'):'');
    const condition=f=>f.secret?secretCondition(f):isBoss(f)?bossCondition(f):L('CPU戦で「'+f.ja+'」を'+f.goal+'回達成','Achieve '+f.en+' '+f.goal+' '+(f.goal===1?'time':'times')+' in CPU battles');
    const availability=p=>p.unlocked?L('解放済み','Unlocked'):p.known?L('未解放','Locked'):L('未確認','Unverified');
    const cpuLabel=p=>p.known?String(p.cpu):p.cpu?L(p.cpu+'以上',p.cpu+'+'): '—';
    const updateDetail=()=>{
        if(!current)return;
        const f=current, exclusive=f===troyFlag, boss=isBoss(f);
        if((exclusive&&!hasPrivateFlag)||(f.secret&&!progress(f).unlocked)){if(overlay.open)overlay.close();return;}
        const p=exclusive?{unlocked:true}:progress(f), title=make('h2','',label(f));title.id='ktFlagDetailTitle';
        const img=make('img','kt-flag-detail-art');img.alt='';img.src=f.image;
        const readout=make('p','kt-flag-detail-count',boss?L('討伐数 ','Defeats ')+cpuLabel(p)+' / '+f.goal:
            L('CPU戦 ','CPU ')+cpuLabel(p)+' / '+f.goal+'　'+L('（オンライン '+(p.online??'—')+'回）','(Online '+(p.online??'—')+')'));
        const caption=make('p','kt-flag-condition',f.secret?secretCondition(f):boss?L('解放条件：','Unlock: ')+bossCondition(f):
            L('解放条件：CPU戦で'+f.goal+'回達成','Unlock: '+f.goal+' CPU '+(f.goal===1?'achievement':'achievements')));
        const state=make('strong','kt-flag-state',availability(p));state.dataset.unlocked=String(p.unlocked);
        if(exclusive)detail.replaceChildren(img,title,make('p','kt-flag-condition',L('あなただけの旗','Your exclusive flag')),state);
        else detail.replaceChildren(img,title,caption,...(f.secret?[]:[readout]),state);
        if(p.unlocked){
            const choices=make('div','kt-flag-equip-actions'), status=make('small','');
            status.setAttribute('role','status');
            if(!exclusive&&!boss){
            const practice=make('button','kt-button',practiceFlag()?.id===f.id?L('練習用の旗を外す','Remove practice flag'):L('練習で掲げる','Fly in practice'));
            practice.type='button';
            practice.onclick=()=>{
                if(savePracticeFlag(practiceFlag()?.id===f.id?null:f.id)){
                    updateDetail();detail.querySelector('[data-practice-flag]').focus({preventScroll:true});
                }else status.textContent=L('このブラウザでは保存できません。','This browser cannot save your choice.');
            };
            practice.dataset.practiceFlag='true'; choices.append(practice);
            }
            if(loadoutKnown && (exclusive || onlineFlag===f.id || (boss?p.unlocked:f.pvpOnly?(match?.online?.[f.id]??0)>=f.goal:(match?.cpu?.[f.id]??0)+(f.secret?(match?.online?.[f.id]??0):0)>=f.goal))){
                const button=make('button','kt-button',onlineFlag===f.id?L('対戦用の旗を外す','Remove match flag'):boss?L('対戦で掲げる','Fly in matches'):L('オンライン対戦で掲げる','Fly in online matches'));
                button.type='button';button.dataset.onlineFlag='true';choices.append(button);
                button.onclick=async()=>{
                    button.disabled=true;
                    try{
                        const response=await fetch('/api/flag-loadout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({flagId:onlineFlag===f.id?null:f.id})});
                        const data=await response.json();
                        if(!response.ok||!(data.flagId===null||findFlag(data.flagId)))throw new Error();
                        onlineFlag=data.flagId;
                        if(current===f&&overlay.open){updateDetail();detail.querySelector('[data-online-flag]')?.focus({preventScroll:true});}
                    }catch{
                        status.textContent=L('対戦用の旗を変更できませんでした。','Could not change your match flag.');
                        button.disabled=false;
                    }
                };
            }else if(loadoutKnown){
                choices.append(make('small','',f.secret?L('対戦で掲げるには、レート戦でも達成してください。','Meet this goal in a rated match to fly it online.'):L('オンライン対戦で掲げるには、CPUレート戦で同じ条件を達成してください。','To fly this flag online, meet the same goal in rated CPU battles.')));
            }
            choices.append(status); detail.append(choices);
        }
        close.setAttribute('aria-label',L('詳細を閉じる','Close details'));
    };
    const draw=({refreshDetail=true}={})=>{
        const known=match!==null, ordinary=[...roleFlags,...accountBossFlags.filter(flag=>Number.isSafeInteger(bossCounts[accountFlagCountKey(flag)]) && (!flag.secret || progress(flag).unlocked))];
        const flags=[...ordinary,...secretRoleFlags.filter(f=>progress(f).unlocked)];
        const cells=(hasPrivateFlag?[troyFlag,...flags]:flags).map(f=>{
            const exclusive=f===troyFlag,p=exclusive?{unlocked:true}:progress(f),button=make('button','kt-stock-card');
            button.type='button';button.dataset.flagId=f.id;button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',overlay.id);
            button.setAttribute('aria-label',label(f)+' · '+(exclusive?L('専用旗','Exclusive flag'):availability(p)+' · '+condition(f)));
            const art=make('img','kt-stock-thumb');art.alt='';art.src=f.image;art.decoding='async';
            const tag=make('small','kt-flag-tile-progress',exclusive?L('専用旗','Exclusive flag'):p.unlocked?L('解放済み','Unlocked'):(isBoss(f)?L('討伐 ','Defeats '):'CPU ')+cpuLabel(p)+' / '+f.goal);tag.dataset.unlocked=String(p.unlocked);
            button.append(art,make('strong','',label(f)),tag);
            button.onclick=()=>{current=f;updateDetail();overlay.showModal();overlay.scrollTop=0;close.focus({preventScroll:true});};
            return button;
        });
        // Preserve the user's place (including keyboard focus) when network counts arrive.
        const scroll=room.querySelector('.kt-shop-stock'),pos=scroll.scrollTop,focus=document.activeElement?.dataset.flagId;
        grid.replaceChildren(...cells);scroll.scrollTop=pos;if(focus)grid.querySelector('[data-flag-id="'+focus+'"]')?.focus({preventScroll:true});
        const earned=flags.filter(f=>progress(f).unlocked).length;
        summary.textContent=known?L('解放済み ','Unlocked ')+earned+' / '+flags.length:
            phase==='loading'?L('記録を読み込み中…','Loading records…'):L('練習記録で確認済み ','Confirmed in practice: ')+earned+' / '+flags.length;
        note.textContent=known&&match.unclassified>0?L('判別できない過去の記録は対象外。','Unclassified historical records are excluded.'):
            phase==='offline'?L('対戦記録を取得できません。開き直して再確認してください。','Match records are unavailable. Reopen to retry.'):
            flags.some(f=>f.secret&&!isBoss(f))?L('通常の旗はCPU戦で解放。隠し実績の旗は、それぞれの条件で解放されます。','CPU battles unlock standard flags. Each secret flag has its own unlock condition.'):
            L('解放はCPU戦（練習・レート戦）のみ。オンラインは参考記録。','CPU practice and rated CPU battles unlock flags. Online play is tracked separately.');
        if(refreshDetail)updateDetail();
    };
    overlay.addEventListener('close',()=>{
        const f=current;current=null;
        if(f&&room.open)grid.querySelector('[data-flag-id="'+f.id+'"]')?.focus({preventScroll:true});
    });
    room.addEventListener('close',()=>{controller?.abort();controller=null;});
    return async()=>{
        controller?.abort();const req=new AbortController();controller=req;
        phase='loading';local=readPracticeRecords();match=null;loadoutKnown=false;hasPrivateFlag=false;bossCounts={};draw();
        // Legacy hosts and unauthenticated browsers do not have an account ledger.
        const defeatsRequest=fetch('/api/me',{credentials:'same-origin',cache:'no-store',signal:req.signal})
            .then(async response=>{
                if(!response.ok)return;
                const user=(await response.json())?.user;
                if(req.signal.aborted)return;
                for(const flag of accountBossFlags){
                    const key=accountFlagCountKey(flag), n=user?.[key];
                    if(Number.isSafeInteger(n)&&n>=0)bossCounts[key]=n;
                }
                draw({refreshDetail:!!current&&isBoss(current)});
            }).catch(()=>{});
        try{
            const response=await fetch('/api/flag-role-records',{credentials:'same-origin',cache:'no-store',signal:req.signal});
            if(!response.ok)throw new Error('unavailable');
            const data=await response.json();
            if(!integerMap(data?.cpu)||!integerMap(data.online))throw new Error('unpartitioned records');
            if(req.signal.aborted)return;
            match=data;phase='ready';
        }catch{
            if(req.signal.aborted)return;
            phase='offline';
        }
        draw();
        try{
            const response=await fetch('/api/flag-loadout',{credentials:'same-origin',cache:'no-store',signal:req.signal});
            if(!response.ok)return;
            const data=await response.json();
            if(req.signal.aborted||!(data.flagId===null||findFlag(data.flagId)))return;
            onlineFlag=data.flagId;loadoutKnown=true;hasPrivateFlag=data.hasTroyFlag===true;
            draw();
        }catch{ /* Practice remains available without a connection. */ }
        await defeatsRequest;
    };
}
