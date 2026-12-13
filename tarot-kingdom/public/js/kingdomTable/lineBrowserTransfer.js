import {activeTableLanguage} from './tableLocale.js?v=english-audit-v1';
const el=id=>document.getElementById(id);
const L=(ja,en)=>activeTableLanguage()==='en'?en:ja;
const errorCopy=code=>({
  line_required:L('LINEでログインしてからお試しください。','Sign in with LINE first.'),
  browser_required:L('元のデータが入っているブラウザでお試しください。','Open this in the browser that contains your game data.'),
  original_browser_required:L('引き継ぎ元のブラウザでお試しください。','Use the original browser, not one linked through a transfer code.'),
  active_match:L('対戦や待機部屋を終えてからお試しください。','Finish or leave the current match or lobby first.'),
  line_has_data:L('LINE側に別のデータがあるため、引き継げません。','This LINE account already has separate data. Nothing was overwritten.'),
  browser_already_linked:L('このブラウザのデータは、すでに別のLINEアカウントにつながっています。','This browser’s data is already linked to another LINE account.'),
  confirm_again:L('確認の期限が切れたか、データが変わりました。閉じてから開き直してください。','The confirmation expired or the data changed. Close this window and open it again.'),
})[code]??L('引き継げませんでした。通信を確認してお試しください。','Could not transfer the data. Check your connection and try again.');

export function installLineBrowserTransfer({onLinked}){
  const dialog=el('ktLineTransfer'), launch=el('ktLineTransferOpen'), next=el('ktLineTransferSignIn');
  const question=el('ktLineTransferOverwrite'), warning=el('ktLineTransferWarning');
  const confirm=el('ktLineTransferConfirm'), status=el('ktLineTransferStatus'), close=el('ktLineTransferClose'), preview=el('ktLineTransferProfile');
  let provider=null, pending=false, confirmation=null, busy=false, overwrite=false, nonce=0, openedFrom=null;
  const copy=()=>{next.href='/auth/troy/start?'+new URLSearchParams({transfer:'browser',lang:activeTableLanguage()});};
  document.addEventListener('table-language-change',copy);
  async function exchange(proof,replace=false){
    const response=await fetch('/api/line-browser-transfer',proof?{method:'POST',headers:{'X-KT-Link-Confirmation':proof,...(replace?{'X-KT-Link-Intent':'overwrite'}:{})}}:{cache:'no-store'});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error);
    return data;
  }
  async function show(){
    copy();confirmation=null;overwrite=false;confirm.hidden=true;preview.hidden=true;question.hidden=warning.hidden=true;
    confirm.textContent=L('このデータをLINEで使う','Use this data with LINE');
    close.textContent=L('閉じる','Close');status.textContent='';
    next.hidden=provider!=='guest';
    el('ktLineTransferIntro').hidden=provider!=='guest';
    if(!dialog.open){openedFrom=document.activeElement;dialog.showModal();}
    if(provider!=='line')return;
    const turn=++nonce;
    status.textContent=L('確認中…','Checking…');
    try{
      const data=await exchange(null);
      if(turn!==nonce||!dialog.open)return;
      if(data.linked){done();return;}
      const {name,rating,games}=data.profile;
      preview.textContent=L(`引き継ぐデータ：${name}（レート ${rating}・${games}戦）`,`Data to transfer: ${name} (rating ${rating}, ${games} matches)`);
      preview.hidden=false;
      if(data.replace){
        overwrite=true;
        question.textContent=L(`LINE側の「${data.replace.name}」のデータを上書きしますか？`,`Overwrite the LINE game data for “${data.replace.name}”?`);
        warning.textContent=L('LINE側の戦績や持ち物が、ブラウザのデータに置き換わります。元には戻せません。','The browser data will replace the LINE account’s results and items. This can’t be undone.');
        question.hidden=warning.hidden=false;
        confirm.textContent=L('上書きして引き継ぐ','Overwrite and transfer');
        close.textContent=L('キャンセル','Cancel');
        close.focus();
      }
      confirmation=data.confirmation;
      confirm.hidden=false;confirm.disabled=false;status.textContent='';
    }catch(error){if(turn===nonce&&dialog.open)status.textContent=errorCopy(error.message);}
  }
  function done(){
    confirm.hidden=true;preview.hidden=question.hidden=warning.hidden=true;close.textContent=L('閉じる','Close');status.textContent=L('LINEに引き継ぎました。','Your browser data is now linked to LINE.');
    const url=new URL(location.href);
    if (url.searchParams.has('line-import')){
      url.searchParams.delete('line-import');
      history.replaceState(history.state,'',url);
    }
    void onLinked();
  }
  launch.addEventListener('click',show);
  confirm.addEventListener('click',async()=>{
    if(!confirmation||busy)return;
    busy=true;confirm.disabled=true;close.disabled=true;
    try { await exchange(confirmation,overwrite); done(); }
    catch(error){ status.textContent=errorCopy(error.message);confirm.disabled=false; }
    finally {close.disabled=false;busy=false;}
  });
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  dialog.addEventListener('close',()=>{
    nonce++;confirmation=null;
    if(openedFrom instanceof HTMLElement&&openedFrom.isConnected)openedFrom.focus();
  });
  return (profile,importing)=>{
    provider=profile?.authProvider;
    launch.hidden=!(profile?.lineAvailable&&['guest','line'].includes(provider));
    if(importing&&provider==='line'&&!pending){pending=true;void show();}
  };
}
