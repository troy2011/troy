import { activeTableLanguage } from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
const $=id=>document.getElementById(id);
const dialog=$('ktTransfer'), open=$('ktTransferOpen'), issueOpen=$('ktTransferIssueOpen'), receiveOpen=$('ktTransferReceiveOpen');
const choices=$('ktTransferChoices'), issue=$('ktTransferIssuePane'), receive=$('ktTransferReceivePane');
const back=$('ktTransferBack'), code=$('ktTransferCode'), input=$('ktTransferInput');
const copy=$('ktTransferCopy'), cancel=$('ktTransferCancelCode'), submit=$('ktTransferReceive');
const live=$('ktTransferStatus'), expiry=$('ktTransferExpiry');
const L=(ja,en)=>activeTableLanguage()==='en'?en:ja;
const initialCopy=[...dialog.querySelectorAll('[data-kt-guest-en]')].map(node=>[node,node.textContent]);
const errorText=key=>({
  active_match:L('対戦や待機部屋を終えてからお試しください。','Finish or leave your current match or lobby first.'),
  receiver_has_data:L('このブラウザには別のデータがあるので、上書きしません。まだ遊んでいないブラウザでお試しください。','This browser already has separate data. Nothing was overwritten. Try a browser you have not played on.'),
  code_unavailable:L('このコードは使えません。入力を確認するか、元のブラウザで新しく発行してください。','This code is unavailable. Check it or get a new code on the original browser.'),
  invalid_code:L('16文字のコードを確認してください。ハイフンや空白は省けます。','Check the 16-character code. Hyphens and spaces are optional.'),
  guest_only:L('ゲストの状態でお試しください。','This feature is available to guests only.'),
})[key] ?? L('通信を確認して、もう一度お試しください。','Check your connection and try again.');
const note=text=>{live.textContent=text;};
let expires=0,timer,busy=false;
function refreshLanguage(){
  for(const [el,ja] of initialCopy)el.textContent=L(ja,el.dataset.ktGuestEn);
}
document.addEventListener('table-language-change',refreshLanguage);
function show(page,focus){
  choices.hidden=page!=='choose';
  issue.hidden=page!=='issue';
  receive.hidden=page!=='receive';
  back.hidden=page==='choose';
  note('');
  if(focus)focus.focus();
}
function freeze(value){
  busy=value;
  for(const button of [issueOpen,receiveOpen,back,copy,cancel,submit])button.disabled=value;
  dialog.setAttribute('aria-busy',String(value));
}
async function api(op, data = {}){
  const response=await fetch('/api/guest-transfer/'+op,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'});
  const body=await response.json().catch(()=>null);
  if(!response.ok || !body)throw new Error(body?.error||'network');
  return body;
}
function updateClock(){
  const remaining=Math.max(0,Math.ceil((expires-Date.now())/1000));
  const clock=String(Math.floor(remaining/60))+':'+String(remaining%60).padStart(2,'0');
  expiry.textContent=remaining?L('あと '+clock+' · 1回だけ使えます','Expires in '+clock+' · One use only'):L('期限切れ。戻って新しいコードを発行してください。','Expired. Go back to get a new code.');
  if(!remaining){
    clearInterval(timer);
    code.value='';
    copy.disabled=true;
  }
}
open.addEventListener('click',()=>{
  if(busy||dialog.open)return;
  clearInterval(timer);
  code.value=input.value='';
  refreshLanguage();
  dialog.showModal();
  show('choose',issueOpen);
});
dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
dialog.querySelector('header form').addEventListener('submit',event=>{if(busy)event.preventDefault();});
dialog.addEventListener('close',()=>{
  code.value=input.value='';
  clearInterval(timer);
  if(document.getElementById('ktSettingsDialog').open)open.focus({preventScroll:true});
});
back.addEventListener('click',()=>show('choose',issueOpen));
receiveOpen.addEventListener('click',()=>show('receive',input));
issueOpen.addEventListener('click',async()=>{
  if(busy)return;
  freeze(true);
  note(L('コードを発行中…','Getting a code…'));
  let issued=false;
  try {
    const data=await api('issue');
    if(typeof data.code!=='string'||!Number.isFinite(data.validForSeconds))throw new Error('network');
    code.value=data.code;
    expires=Date.now()+data.validForSeconds*1000;
    clearInterval(timer);timer=setInterval(updateClock,1000);
    show('issue');
    issued=true;
  } catch(error){note(errorText(error.message));}
  finally{
    freeze(false);
    if(issued){updateClock();copy.focus();}
  }
});
copy.addEventListener('click',async()=>{
  if(!code.value || Date.now()>=expires)return;
  try {
    await navigator.clipboard.writeText(code.value);
    note(L('コピーしました。新しいブラウザで貼り付けてください。','Copied. Paste it in the new browser.'));
  } catch{
    code.focus();code.select();
    note(L('コードを選択しました。長押しやコピー操作でコピーできます。','Code selected. Use your browser’s copy command.'));
  }
});
cancel.addEventListener('click',async()=>{
  if(busy)return;
  freeze(true);
  try {
    await api('cancel');
    clearInterval(timer);code.value='';
    show('choose');
    note(L('このコードは無効になりました。','This code is now invalid.'));
  } catch(error){note(errorText(error.message));}
  finally{freeze(false);if(choices.hidden===false)issueOpen.focus();}
});
receive.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy)return;
  freeze(true);
  note(L('引き継ぎ中…','Connecting your data…'));
  try {
    const data=await api('receive',{code:input.value});
    if(data.linked!==true)throw new Error('network');
    try{sessionStorage.setItem('kt-transfer-complete','1');}catch{/* Linked data is already on the server. */}
    location.replace('/tarot-kingdom-table.html');
  } catch(error){
    freeze(false);note(errorText(error.message));input.focus();
  }
});
try{
  if(sessionStorage.getItem('kt-transfer-complete')==='1'){
    sessionStorage.removeItem('kt-transfer-complete');
    refreshLanguage();
    dialog.showModal();show('choose');
    note(L('引き継ぎが完了しました。これまでの戦績や持ち物で遊べます。','Transfer complete. Your record and items are ready.'));
  }
}catch{/* The game still works when sessionStorage is blocked. */}
