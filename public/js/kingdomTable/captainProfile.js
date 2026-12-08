import {activeTableLanguage, translateTable as tr} from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import {avatars,avatarImage} from './avatarArt.js?v=whole-hand-grips-v2';

const $=id=>document.getElementById(id);
const copy=(ja,en)=>activeTableLanguage()==='en'?en:ja;

export function installCaptainProfile({readUser,ensureUser,request,receive}){
    const dialog=$('ktCaptainProfile'), form=$('ktCaptainForm'), name=$('ktCaptainName');
    const crew=$('ktCaptainCrew'), options=$('ktCaptainOptions'), feedback=$('ktCaptainStatus');
    const save=$('ktCaptainSave'), close=$('ktCaptainClose'), later=$('ktCaptainLater');
    const buttons=[...document.querySelectorAll('[data-captain-editor]')];
    let baseline='', starter=false, selected=null, ready=false, saving=false, opening=0, opener;
    function refresh(){
        const user=readUser();
        for(const button of buttons){
            button.hidden=!user || !Object.hasOwn(user,'avatarId');
            const needsName=!user?.name||user.name==='旅人', needsAvatar=user?.avatarId===null;
            button.classList.toggle('kt-captain-link--incomplete', !button.hidden && (needsName || needsAvatar));
            button.textContent=needsAvatar
                ? needsName ? copy('名前と無料アバターを設定','Set your name and free avatar') : copy('無料アバターを選ぶ','Choose a free avatar')
                : needsName ? copy('対戦名を設定','Set your player name') : copy('プロフィール設定','Profile settings');
        }
    }
    function localize(){
        $('ktCaptainTitle').textContent=copy('プロフィール設定','Profile settings');
        $('ktCaptainNameLabel').textContent=copy('対戦で使う名前','Player name');
        $('ktCaptainCrewLabel').textContent=copy('最初のアバター（無料）','First avatar (free)');
        $('ktCaptainCrewNote').textContent=copy('7人から1人選べます。無料で選べるのは一度だけ。','One free choice from seven.');
        name.placeholder=copy('旅人','Traveler');
        save.textContent=copy('保存','Save');
        close.textContent=copy('閉じる','Close');
        later.textContent=copy('あとで','Later');
        for(const tile of options.children) tile.lastElementChild.textContent=tr(avatars[Number(tile.dataset.starterAvatar)].name);
        refresh();
    }
    function update(){
        const value=name.value.trim();
        save.disabled=!ready||saving||(!value&&selected===null)||(value===baseline&&selected===null);
        name.disabled=!ready||saving;
        for(const tile of options.children){
            tile.disabled=saving;
            tile.setAttribute('aria-pressed',String(Number(tile.dataset.starterAvatar)===selected));
        }
    }
    async function open(event){
        if(dialog.open)return;
        const stamp=++opening;
        opener=event.currentTarget;
        baseline=''; name.value=''; selected=null; ready=false; starter=false; crew.hidden=true; options.replaceChildren();
        localize(); update();
        feedback.textContent=copy('読み込み中…','Loading…');
        dialog.showModal();
        try{
            if(!await ensureUser())throw new Error('no profile');
            const user=readUser(), shop=await request('/api/avatar-shop');
            if(stamp!==opening||!dialog.open)return;
            baseline=user.name==='旅人'?'':user.name||'';
            name.value=baseline;
            starter=shop.starterClaimed===false;
            crew.hidden=!starter;
            if(starter)for(const avatar of avatars.slice(0,7)){
                const tile=document.createElement('button'), label=document.createElement('span');
                tile.type='button';tile.className='kt-captain-option';tile.dataset.starterAvatar=String(avatar.id);
                label.textContent=tr(avatar.name);
                tile.append(avatarImage(avatar.icon,'kt-avatar-shop-icon'),label);
                tile.addEventListener('click',()=>{selected=avatar.id;update();});
                options.append(tile);
            }
            ready=true;feedback.textContent='';
        }catch{
            if(stamp===opening&&dialog.open)feedback.textContent=copy('読み込めませんでした。閉じてからもう一度お試しください。','Could not load your profile. Close and try again.');
        }finally{if(stamp===opening)update();}
    }
    form.addEventListener('submit',async event=>{
        event.preventDefault();
        if(save.disabled)return;
        const value=name.value.trim();
        const body={...(value&&value!==baseline?{name:value}:{}),...(starter&&selected!==null?{starterAvatarId:selected}:{})};
        saving=true;update();
        feedback.textContent=copy('保存中…','Saving…');
        try{
            const result=await request('/api/profile',body);
            receive(result); refresh();
            if(dialog.open)dialog.close();
        }catch(error){
            if(error.status===409){
                await receive(null);
                starter=false;selected=null;crew.hidden=true;
                feedback.textContent=copy('無料アバターは選択済みです。名前はここで保存できます。','Your free avatar is already selected. You can still save a name here.');
            }else feedback.textContent=copy('保存できませんでした。入力を確認してもう一度お試しください。','Could not save. Check your entry and try again.');
        }finally{saving=false;update();}
    });
    for(const button of buttons)button.addEventListener('click',open);
    close.onclick=later.onclick=()=>{if(!saving)dialog.close();};
    dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
    dialog.addEventListener('close',()=>opener?.focus({preventScroll:true}));
    name.addEventListener('input',update);
    document.addEventListener('table-language-change',localize);
    return refresh;
}
