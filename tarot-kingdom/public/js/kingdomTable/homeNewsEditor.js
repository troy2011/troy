const form=document.getElementById('editor'), mode=document.getElementById('mode');
const fields=document.getElementById('messages'), ja=document.getElementById('ja'), en=document.getElementById('en');
const status=document.getElementById('status'), line=document.getElementById('line');
const endpoint='/api/home-news/editor';
const showFields=()=>{
  fields.hidden=mode.value!=='custom';
  ja.required=en.required=!fields.hidden;
};
mode.addEventListener('change',showFields);

fetch(endpoint,{cache:'no-store',credentials:'same-origin'})
  .then(async response=>{
    if (response.status===403) {
      status.textContent='ニュースの編集には管理者のLINEログインが必要です。';
      line.hidden=false;
      return;
    }
    if (!response.ok) throw Error();
    const news=await response.json();
    mode.value=news.mode; ja.value=news.ja??''; en.value=news.en??'';
    showFields(); form.hidden=false;
    status.textContent='保存した文面は、再公開せずにホームに反映されます。';
  })
  .catch(()=>{status.textContent='ニュースを読み込めませんでした。';});

form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;
  try {
    const response=await fetch(endpoint,{
      method:'PUT',credentials:'same-origin',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({mode:mode.value,ja:ja.value,en:en.value}),
    });
    if (response.status===400) {
      status.textContent='日本語と英語をそれぞれ180文字以内で入力してください。';
      return;
    }
    if (!response.ok) throw Error();
    status.textContent='保存しました。';
  } catch { status.textContent='保存できませんでした。ログイン状態をご確認ください。'; }
  finally { button.disabled=false; }
});
