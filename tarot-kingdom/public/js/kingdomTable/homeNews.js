import {activeTableLanguage} from './tableLocale.js?v=english-audit-v1';

const fallback={ja:'次のクラーケン襲来に備えろ！',en:'Prepare for the next Kraken attack!'};
let hasRaidNews=false, entry={mode:'automatic'}, installed=false;
let root, label, copy, pause, inFlight;

export function setHomeRaidNewsReady(value) {
  hasRaidNews=value===true;
  if (installed) render();
}

function render() {
  const language=activeTableLanguage(), english=language==='en';
  const text=entry.mode==='custom' ? entry[language]
    : entry.mode==='automatic' && hasRaidNews ? fallback[language] : '';
  root.hidden=!text;
  label.textContent=english?'NEWS':'ニュース';
  if (copy.textContent!==text) {
    copy.textContent=text;
    root.style.setProperty('--kt-home-news-duration',Math.max(16,12+Array.from(text).length/5)+'s');
  }
  pause.setAttribute('aria-label',english?'Pause news':'ニュースを一時停止');
}

function refresh() {
  if (inFlight || document.hidden || document.getElementById('ktSetup')?.hidden) return;
  inFlight=fetch('/api/home-news',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(5000)})
    .then(response=>response.ok ? response.json() : null)
    .then(data=>{
      if (data?.mode==='off' || data?.mode==='automatic' ||
        (data?.mode==='custom' && typeof data.ja==='string' && data.ja && typeof data.en==='string' && data.en)) {
        entry=data; render();
      }
    }).catch(()=>{}).finally(()=>{inFlight=null;});
}

export function installHomeNews() {
  root=document.getElementById('ktHomeNews');
  if (!root || installed) return;
  installed=true;
  label=document.getElementById('ktHomeNewsLabel');
  copy=document.getElementById('ktHomeNewsText');
  pause=document.getElementById('ktHomeNewsPause');
  const viewport=copy.parentElement;
  const fit=new ResizeObserver(()=>{
    // Only the static, wrapped copy can overflow vertically. Avoid an extra tab stop for short news.
    if (viewport.scrollHeight>viewport.clientHeight) viewport.tabIndex=0;
    else viewport.removeAttribute('tabindex');
  });
  fit.observe(copy);
  fit.observe(viewport);
  pause.addEventListener('click',()=>{
    const paused=root.toggleAttribute('data-paused');
    pause.setAttribute('aria-pressed',String(paused));
    pause.firstElementChild.textContent=paused?'▶':'Ⅱ';
  });
  document.addEventListener('table-language-change',render);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  const setup=document.getElementById('ktSetup');
  new MutationObserver(records=>{
    if (records.some(change=>change.target===setup && !setup.hidden)) refresh();
  }).observe(setup,{attributes:true,attributeFilter:['hidden']});
  window.setInterval(refresh,60000);
  render();
  refresh();
}
